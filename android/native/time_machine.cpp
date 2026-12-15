#define XR_USE_PLATFORM_ANDROID
#define XR_USE_GRAPHICS_API_OPENGL_ES
#include <jni.h>
#include <android/log.h>
#include <EGL/egl.h>
#include <GLES3/gl3.h>
#include <GLES2/gl2ext.h>
#include <openxr/openxr.h>
#include <openxr/openxr_platform.h>
#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <deque>
#include <mutex>
#include <string>
#include <thread>
#include <vector>
#include <time.h>

namespace {
#define INFO(...) __android_log_print(ANDROID_LOG_INFO,"TimeMachineNative",__VA_ARGS__)
#define WARN(...) __android_log_print(ANDROID_LOG_WARN,"TimeMachineNative",__VA_ARGS__)
constexpr XrViewConfigurationType stereo = XR_VIEW_CONFIGURATION_TYPE_PRIMARY_STEREO;
constexpr auto validPose = XR_SPACE_LOCATION_POSITION_VALID_BIT | XR_SPACE_LOCATION_ORIENTATION_VALID_BIT;
constexpr const char* emptyViews = "{\"id\":0,\"eyes\":[],\"hands\":{\"left\":null,\"right\":null}}";
using Eyes = std::array<XrView,2>;
struct Snapshot { jlong id; Eyes eyes; bool room=false; };
std::mutex lifecycle, tracking;
std::thread worker;
std::atomic<bool> exiting{false}, resumed{true}, frameAvailable{false};
std::string packet = emptyViews;
std::deque<Snapshot> poses;
jlong nextId = 0;
int64_t nowNs() { timespec t{}; clock_gettime(CLOCK_MONOTONIC,&t); return t.tv_sec*1000000000LL+t.tv_nsec; }
XrPosef identity() { XrPosef p{}; p.orientation.w=1; return p; }
bool xrOK(XrResult r,const char* name) {
    if(XR_SUCCEEDED(r)) return true;
    WARN("%s: OpenXR %d",name,r); return false;
}
bool javaOK(JNIEnv* env,const char* name) {
    if(!env->ExceptionCheck()) return true;
    env->ExceptionDescribe(); env->ExceptionClear(); WARN("%s: Java exception",name); return false;
}
template<class T> T proc(XrInstance instance,const char* name) {
    PFN_xrVoidFunction p=nullptr;
    xrGetInstanceProcAddr(instance,name,&p);
    return reinterpret_cast<T>(p);
}
void poseJSON(std::string& s,const XrPosef& p) {
    char b[220];
    snprintf(b,sizeof(b),"\"p\":[%.6f,%.6f,%.6f],\"q\":[%.7f,%.7f,%.7f,%.7f]",
        p.position.x,p.position.y,p.position.z,p.orientation.x,p.orientation.y,p.orientation.z,p.orientation.w);
    s+=b;
}
struct EyeTarget {
    XrSwapchain chain=XR_NULL_HANDLE;
    int w=0,h=0;
    std::vector<XrSwapchainImageOpenGLESKHR> images;
    bool evidence=false;
};
struct Runtime {
    JavaVM* vm;
    JNIEnv* env;
    jobject activity;
    XrInstance instance=XR_NULL_HANDLE;
    XrSystemId system=XR_NULL_SYSTEM_ID;
    XrSession session=XR_NULL_HANDLE;
    XrSpace local=XR_NULL_HANDLE, gazeSpace=XR_NULL_HANDLE;
    XrActionSet actions=XR_NULL_HANDLE;
    XrAction gazeAction=XR_NULL_HANDLE;
    bool handsEnabled=false,gazeEnabled=false,actionsAttached=false,running=false;
    XrSessionState state=XR_SESSION_STATE_UNKNOWN;
    XrEnvironmentBlendMode blend=XR_ENVIRONMENT_BLEND_MODE_OPAQUE;
    bool passthroughExt=false,alphaEnvironment=false,roomActive=false,attempted=false;
    int reportedRoom=-1;
    XrPassthroughFB passthrough=XR_NULL_HANDLE;
    XrPassthroughLayerFB roomLayer=XR_NULL_HANDLE;
    PFN_xrPassthroughStartFB startRoom=nullptr;
    PFN_xrPassthroughPauseFB pauseRoom=nullptr;
    PFN_xrPassthroughLayerResumeFB resumeLayer=nullptr;
    PFN_xrPassthroughLayerPauseFB pauseLayer=nullptr;
    PFN_xrDestroyPassthroughLayerFB destroyLayer=nullptr;
    PFN_xrDestroyPassthroughFB destroyRoom=nullptr;
    XrHandTrackerEXT hands[2]{};
    PFN_xrDestroyHandTrackerEXT destroyHand=nullptr;
    PFN_xrLocateHandJointsEXT locateHand=nullptr;
    EGLDisplay display=EGL_NO_DISPLAY;
    EGLContext context=EGL_NO_CONTEXT;
    EGLSurface pbuffer=EGL_NO_SURFACE;
    EGLConfig config=nullptr;
    EyeTarget eye[2];
    GLuint external=0, program=0, fbo=0,stampFbo=0,stampTexture=0;
    GLint uvMatrix=-1, eyeOffset=-1, decode=-1,packedRoom=-1,readStamp=-1,borderUniform=-1;
    float borderFraction=1.f/64.f;
    int matchedFrames=0,invalidFrames=0;
    bool srgb=false, hasListener=false;
    jobject texture=nullptr, surface=nullptr;
    jmethodID updateTex=nullptr, getMatrix=nullptr, getTime=nullptr, releaseTex=nullptr, releaseSurface=nullptr;
    jfloatArray javaMatrix=nullptr;
    GLfloat matrix[16]{};
    int64_t lastTimestamp=0,firstAckAt=0,lastProbeAt=0;
    Snapshot displayed{};
    bool hasDisplayed=false;

    bool createInstance() {
        auto init=proc<PFN_xrInitializeLoaderKHR>(XR_NULL_HANDLE,"xrInitializeLoaderKHR");
        if(!init) { WARN("Android loader initializer unavailable"); return false; }
        XrLoaderInitInfoAndroidKHR li{XR_TYPE_LOADER_INIT_INFO_ANDROID_KHR};
        li.applicationVM=vm; li.applicationContext=activity;
        if(!xrOK(init(reinterpret_cast<XrLoaderInitInfoBaseHeaderKHR*>(&li)),"xrInitializeLoaderKHR")) return false;
        uint32_t n=0;
        if(!xrOK(xrEnumerateInstanceExtensionProperties(nullptr,0,&n,nullptr),"enumerate extensions")) return false;
        std::vector<XrExtensionProperties> ex(n,{XR_TYPE_EXTENSION_PROPERTIES});
        if(!xrOK(xrEnumerateInstanceExtensionProperties(nullptr,n,&n,ex.data()),"read extensions")) return false;
        auto has=[&](const char* name){return std::any_of(ex.begin(),ex.end(),[&](const auto& e){return !strcmp(name,e.extensionName);});};
        std::vector<const char*> ext{XR_KHR_OPENGL_ES_ENABLE_EXTENSION_NAME};
        if(has(XR_KHR_ANDROID_CREATE_INSTANCE_EXTENSION_NAME)) ext.push_back(XR_KHR_ANDROID_CREATE_INSTANCE_EXTENSION_NAME);
        handsEnabled=has(XR_EXT_HAND_TRACKING_EXTENSION_NAME);
        gazeEnabled=has(XR_EXT_EYE_GAZE_INTERACTION_EXTENSION_NAME);
        if(handsEnabled) ext.push_back(XR_EXT_HAND_TRACKING_EXTENSION_NAME);
        if(gazeEnabled) ext.push_back(XR_EXT_EYE_GAZE_INTERACTION_EXTENSION_NAME);
        passthroughExt=has(XR_FB_PASSTHROUGH_EXTENSION_NAME);
        if(passthroughExt)ext.push_back(XR_FB_PASSTHROUGH_EXTENSION_NAME);
        XrInstanceCreateInfoAndroidKHR android{XR_TYPE_INSTANCE_CREATE_INFO_ANDROID_KHR};
        android.applicationVM=vm; android.applicationActivity=activity;
        XrInstanceCreateInfo ci{XR_TYPE_INSTANCE_CREATE_INFO};
        if(has(XR_KHR_ANDROID_CREATE_INSTANCE_EXTENSION_NAME)) ci.next=&android;
        strcpy(ci.applicationInfo.applicationName,"Questant Time Machine");
        strcpy(ci.applicationInfo.engineName,"TimeMachineNative");
        ci.applicationInfo.apiVersion=XR_MAKE_VERSION(1,0,0);
        ci.enabledExtensionCount=static_cast<uint32_t>(ext.size()); ci.enabledExtensionNames=ext.data();
        if(!xrOK(xrCreateInstance(&ci,&instance),"xrCreateInstance")) return false;
        XrSystemGetInfo si{XR_TYPE_SYSTEM_GET_INFO}; si.formFactor=XR_FORM_FACTOR_HEAD_MOUNTED_DISPLAY;
        if(!xrOK(xrGetSystem(instance,&si,&system),"xrGetSystem")) return false;
        XrSystemHandTrackingPropertiesEXT hp{XR_TYPE_SYSTEM_HAND_TRACKING_PROPERTIES_EXT};
        XrSystemEyeGazeInteractionPropertiesEXT gp{XR_TYPE_SYSTEM_EYE_GAZE_INTERACTION_PROPERTIES_EXT};
        XrSystemProperties props{XR_TYPE_SYSTEM_PROPERTIES};
        if(handsEnabled){hp.next=props.next; props.next=&hp;}
        if(gazeEnabled){gp.next=props.next; props.next=&gp;}
        if(!xrOK(xrGetSystemProperties(instance,system,&props),"xrGetSystemProperties")) return false;
        handsEnabled=handsEnabled&&hp.supportsHandTracking;
        gazeEnabled=gazeEnabled&&gp.supportsEyeGazeInteraction;
        INFO("system=%s handTracking=%d eyeGaze=%d",props.systemName,handsEnabled,gazeEnabled);
        return true;
    }
    bool createSession() {
        auto get=proc<PFN_xrGetOpenGLESGraphicsRequirementsKHR>(instance,"xrGetOpenGLESGraphicsRequirementsKHR");
        XrGraphicsRequirementsOpenGLESKHR req{XR_TYPE_GRAPHICS_REQUIREMENTS_OPENGL_ES_KHR};
        if(!get||!xrOK(get(instance,system,&req),"GLES requirements")) return false;
        display=eglGetDisplay(EGL_DEFAULT_DISPLAY);
        const EGLint attr[]={EGL_SURFACE_TYPE,EGL_PBUFFER_BIT,EGL_RENDERABLE_TYPE,EGL_OPENGL_ES3_BIT,
            EGL_RED_SIZE,8,EGL_GREEN_SIZE,8,EGL_BLUE_SIZE,8,EGL_ALPHA_SIZE,8,EGL_NONE};
        const EGLint ctx[]={EGL_CONTEXT_CLIENT_VERSION,3,EGL_NONE}, pb[]={EGL_WIDTH,16,EGL_HEIGHT,16,EGL_NONE};
        EGLint count=0;
        if(!eglInitialize(display,nullptr,nullptr)||!eglBindAPI(EGL_OPENGL_ES_API)||
           !eglChooseConfig(display,attr,&config,1,&count)||!count) {WARN("EGL config error %x",eglGetError());return false;}
        context=eglCreateContext(display,config,EGL_NO_CONTEXT,ctx);
        pbuffer=eglCreatePbufferSurface(display,config,pb);
        if(context==EGL_NO_CONTEXT||pbuffer==EGL_NO_SURFACE||!eglMakeCurrent(display,pbuffer,pbuffer,context)){
            WARN("EGL context error %x",eglGetError());return false;
        }
        INFO("renderer=%s GLES=%s",glGetString(GL_RENDERER),glGetString(GL_VERSION));
        XrGraphicsBindingOpenGLESAndroidKHR binding{XR_TYPE_GRAPHICS_BINDING_OPENGL_ES_ANDROID_KHR};
        binding.display=display; binding.config=config; binding.context=context;
        XrSessionCreateInfo ci{XR_TYPE_SESSION_CREATE_INFO}; ci.next=&binding;ci.systemId=system;
        if(!xrOK(xrCreateSession(instance,&ci,&session),"xrCreateSession")) return false;
        XrReferenceSpaceCreateInfo space{XR_TYPE_REFERENCE_SPACE_CREATE_INFO};
        space.referenceSpaceType=XR_REFERENCE_SPACE_TYPE_LOCAL;space.poseInReferenceSpace=identity();
        if(!xrOK(xrCreateReferenceSpace(session,&space,&local),"LOCAL space")) return false;
        return true;
    }
    void setupTracking() {
        auto create=proc<PFN_xrCreateHandTrackerEXT>(instance,"xrCreateHandTrackerEXT");
        locateHand=proc<PFN_xrLocateHandJointsEXT>(instance,"xrLocateHandJointsEXT");
        destroyHand=proc<PFN_xrDestroyHandTrackerEXT>(instance,"xrDestroyHandTrackerEXT");
        if(handsEnabled&&create&&locateHand&&destroyHand) for(int i=0;i<2;i++){
            XrHandTrackerCreateInfoEXT info{XR_TYPE_HAND_TRACKER_CREATE_INFO_EXT};
            info.hand=i?XR_HAND_RIGHT_EXT:XR_HAND_LEFT_EXT;info.handJointSet=XR_HAND_JOINT_SET_DEFAULT_EXT;
            xrOK(create(session,&info,&hands[i]),"create hand tracker");
        }
        if(!gazeEnabled) return;
        XrActionSetCreateInfo ai{XR_TYPE_ACTION_SET_CREATE_INFO};
        strcpy(ai.actionSetName,"viewing");strcpy(ai.localizedActionSetName,"Viewing");
        if(!xrOK(xrCreateActionSet(instance,&ai,&actions),"create gaze set"))return;
        XrActionCreateInfo ac{XR_TYPE_ACTION_CREATE_INFO};
        strcpy(ac.actionName,"eye_gaze");strcpy(ac.localizedActionName,"Eye gaze");ac.actionType=XR_ACTION_TYPE_POSE_INPUT;
        if(!xrOK(xrCreateAction(actions,&ac,&gazeAction),"create gaze action"))return;
        XrPath profile=XR_NULL_PATH,path=XR_NULL_PATH;
        if(XR_FAILED(xrStringToPath(instance,"/interaction_profiles/ext/eye_gaze_interaction",&profile))||
           XR_FAILED(xrStringToPath(instance,"/user/eyes_ext/input/gaze_ext/pose",&path)))return;
        XrActionSuggestedBinding b{gazeAction,path};
        XrInteractionProfileSuggestedBinding sb{XR_TYPE_INTERACTION_PROFILE_SUGGESTED_BINDING};
        sb.interactionProfile=profile;sb.countSuggestedBindings=1;sb.suggestedBindings=&b;
        if(!xrOK(xrSuggestInteractionProfileBindings(instance,&sb),"bind eye gaze"))return;
        XrSessionActionSetsAttachInfo at{XR_TYPE_SESSION_ACTION_SETS_ATTACH_INFO};
        at.countActionSets=1;at.actionSets=&actions;
        if(!xrOK(xrAttachSessionActionSets(session,&at),"attach gaze set"))return;
        actionsAttached=true;
        XrActionSpaceCreateInfo sp{XR_TYPE_ACTION_SPACE_CREATE_INFO};sp.action=gazeAction;sp.poseInActionSpace=identity();
        xrOK(xrCreateActionSpace(session,&sp,&gazeSpace),"create gaze space");
    }
    bool targets() {
        uint32_t n=0;
        if(XR_FAILED(xrEnumerateViewConfigurationViews(instance,system,stereo,0,&n,nullptr))||n!=2){WARN("stereo unavailable");return false;}
        std::array<XrViewConfigurationView,2> views{{{XR_TYPE_VIEW_CONFIGURATION_VIEW},{XR_TYPE_VIEW_CONFIGURATION_VIEW}}};
        if(!xrOK(xrEnumerateViewConfigurationViews(instance,system,stereo,2,&n,views.data()),"stereo sizes"))return false;
        if(XR_FAILED(xrEnumerateEnvironmentBlendModes(instance,system,stereo,0,&n,nullptr))||!n)return false;
        std::vector<XrEnvironmentBlendMode> modes(n);
        if(XR_FAILED(xrEnumerateEnvironmentBlendModes(instance,system,stereo,n,&n,modes.data())))return false;
        if(std::find(modes.begin(),modes.end(),blend)==modes.end())blend=modes.front();
        alphaEnvironment=std::find(modes.begin(),modes.end(),XR_ENVIRONMENT_BLEND_MODE_ALPHA_BLEND)!=modes.end();
        INFO("room capabilities FB=%d alphaEnvironment=%d",passthroughExt,alphaEnvironment);
        if(XR_FAILED(xrEnumerateSwapchainFormats(session,0,&n,nullptr))||!n)return false;
        std::vector<int64_t> formats(n);
        if(XR_FAILED(xrEnumerateSwapchainFormats(session,n,&n,formats.data())))return false;
        int64_t format=0;
        for(int f:{GL_SRGB8_ALPHA8,GL_RGBA8}) if(std::find(formats.begin(),formats.end(),f)!=formats.end()){format=f;break;}
        if(!format){WARN("no supported RGBA swapchain format");return false;}
        srgb=format==GL_SRGB8_ALPHA8;
        for(int i=0;i<2;i++){
            auto& t=eye[i];t.w=views[i].recommendedImageRectWidth;t.h=views[i].recommendedImageRectHeight;
            XrSwapchainCreateInfo ci{XR_TYPE_SWAPCHAIN_CREATE_INFO};ci.format=format;ci.sampleCount=1;
            ci.width=t.w;ci.height=t.h;ci.faceCount=1;ci.arraySize=1;ci.mipCount=1;
            ci.usageFlags=XR_SWAPCHAIN_USAGE_COLOR_ATTACHMENT_BIT|XR_SWAPCHAIN_USAGE_SAMPLED_BIT;
            if(!xrOK(xrCreateSwapchain(session,&ci,&t.chain),"create swapchain"))return false;
            if(XR_FAILED(xrEnumerateSwapchainImages(t.chain,0,&n,nullptr))||!n)return false;
            t.images.resize(n,{XR_TYPE_SWAPCHAIN_IMAGE_OPENGL_ES_KHR});
            if(!xrOK(xrEnumerateSwapchainImages(t.chain,n,&n,reinterpret_cast<XrSwapchainImageBaseHeader*>(t.images.data())),"read swapchain images"))return false;
            INFO("eye=%d swapchain=%dx%d count=%u format=%lld",i,t.w,t.h,n,(long long)format);
        }
        return true;
    }
    bool shaders() {
        const char* vs=R"(#version 300 es
out vec2 uv;
void main(){vec2 t=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));uv=t;gl_Position=vec4(t*2.-1.,0.,1.);})";
        const char* fs=R"(#version 300 es
#extension GL_OES_EGL_image_external_essl3 : require
precision highp float;
uniform samplerExternalOES source;
uniform mat4 transform;
uniform float offset;
uniform bool toLinear;
uniform bool packedRoom;
uniform bool readStamp;
uniform float border;
in vec2 uv;
out vec4 color;
void main(){
    if(readStamp){
        float value=texture(source,(transform*vec4(uv.x,border*.5,0.,1.)).xy).r;
        color=vec4(vec3(value),1.);return;
    }
    float x=uv.x*.5+offset;
    vec2 p=(transform*vec4(x,border+(1.-border)*(packedRoom?.25+uv.y*.75:uv.y),0.,1.)).xy;
    vec3 rgb=texture(source,p).rgb;
    float a=packedRoom?texture(source,(transform*vec4(x,border+(1.-border)*uv.y*.25,0.,1.)).xy).r:1.;
    if(toLinear) rgb=mix(rgb/12.92,pow((rgb+.055)/1.055,vec3(2.4)),greaterThan(rgb,vec3(.04045)));
    color=vec4(rgb,a);
})";
        auto compile=[](GLenum type,const char* src){
            GLuint s=glCreateShader(type);glShaderSource(s,1,&src,nullptr);glCompileShader(s);
            GLint ok=0;glGetShaderiv(s,GL_COMPILE_STATUS,&ok);
            if(!ok){char log[512]{};glGetShaderInfoLog(s,sizeof(log),nullptr,log);WARN("shader: %s",log);glDeleteShader(s);return GLuint(0);}
            return s;
        };
        GLuint v=compile(GL_VERTEX_SHADER,vs),f=compile(GL_FRAGMENT_SHADER,fs);
        if(!v||!f)return false;
        program=glCreateProgram();glAttachShader(program,v);glAttachShader(program,f);glLinkProgram(program);
        glDeleteShader(v);glDeleteShader(f);GLint ok=0;glGetProgramiv(program,GL_LINK_STATUS,&ok);
        if(!ok){char log[512]{};glGetProgramInfoLog(program,sizeof(log),nullptr,log);WARN("link: %s",log);return false;}
        uvMatrix=glGetUniformLocation(program,"transform");eyeOffset=glGetUniformLocation(program,"offset");decode=glGetUniformLocation(program,"toLinear");
        packedRoom=glGetUniformLocation(program,"packedRoom");
        readStamp=glGetUniformLocation(program,"readStamp");borderUniform=glGetUniformLocation(program,"border");
        glGenFramebuffers(1,&stampFbo);glBindFramebuffer(GL_FRAMEBUFFER,stampFbo);
        glGenTextures(1,&stampTexture);glBindTexture(GL_TEXTURE_2D,stampTexture);
        glTexStorage2D(GL_TEXTURE_2D,1,GL_RGBA8,32,1);
        glFramebufferTexture2D(GL_FRAMEBUFFER,GL_COLOR_ATTACHMENT0,GL_TEXTURE_2D,stampTexture,0);
        if(glCheckFramebufferStatus(GL_FRAMEBUFFER)!=GL_FRAMEBUFFER_COMPLETE)return false;
        glBindFramebuffer(GL_FRAMEBUFFER,0);
        glUseProgram(program);glUniform1i(glGetUniformLocation(program,"source"),0);
        glGenFramebuffers(1,&fbo);glGenTextures(1,&external);glBindTexture(GL_TEXTURE_EXTERNAL_OES,external);
        glTexParameteri(GL_TEXTURE_EXTERNAL_OES,GL_TEXTURE_MIN_FILTER,GL_LINEAR);glTexParameteri(GL_TEXTURE_EXTERNAL_OES,GL_TEXTURE_MAG_FILTER,GL_LINEAR);
        glTexParameteri(GL_TEXTURE_EXTERNAL_OES,GL_TEXTURE_WRAP_S,GL_CLAMP_TO_EDGE);glTexParameteri(GL_TEXTURE_EXTERNAL_OES,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE);
        return glGetError()==GL_NO_ERROR;
    }
    bool startSurface() {
        jclass tc=env->FindClass("android/graphics/SurfaceTexture"),sc=env->FindClass("android/view/Surface"),ac=env->GetObjectClass(activity);
        jmethodID ctor=env->GetMethodID(tc,"<init>","(I)V");
        jmethodID size=env->GetMethodID(tc,"setDefaultBufferSize","(II)V");
        updateTex=env->GetMethodID(tc,"updateTexImage","()V");getMatrix=env->GetMethodID(tc,"getTransformMatrix","([F)V");
        getTime=env->GetMethodID(tc,"getTimestamp","()J");releaseTex=env->GetMethodID(tc,"release","()V");
        jmethodID surfCtor=env->GetMethodID(sc,"<init>","(Landroid/graphics/SurfaceTexture;)V");
        releaseSurface=env->GetMethodID(sc,"release","()V");
        jmethodID deliver=env->GetMethodID(ac,"onGameSurface","(Landroid/view/Surface;II)V");
        if(!javaOK(env,"Surface bridge")||!deliver)return false;
        texture=env->NewObject(tc,ctor,(jint)external);
        if(!javaOK(env,"new SurfaceTexture")||!texture)return false;
        // Keep the source aspect ratio of each runtime eye even when the renderer is capped.
        float scale=std::min(1.f,1280.f/std::max(eye[0].w,eye[0].h));
        int ew=std::max(2,2*int(eye[0].w*scale*.5f)),h=std::max(2,2*int(eye[0].h*scale*.5f));
        env->CallVoidMethod(texture,size,(jint)(2*ew),(jint)h);
        borderFraction=std::round(float(h)/64.f)/float(h);
        jmethodID watch=env->GetMethodID(ac,"watchGameTexture","(Landroid/graphics/SurfaceTexture;)V");
        if(watch){env->CallVoidMethod(activity,watch,texture);hasListener=javaOK(env,"texture listener");}
        else env->ExceptionClear();
        surface=env->NewObject(sc,surfCtor,texture);
        if(!javaOK(env,"new Surface")||!surface)return false;
        javaMatrix=env->NewFloatArray(16);
        env->CallVoidMethod(activity,deliver,surface,(jint)(2*ew),(jint)h);
        INFO("delivered stereo Surface %dx%d listener=%d",2*ew,h,hasListener);
        return javaOK(env,"onGameSurface");
    }
    void handJSON(std::string& s,int i,XrTime when) {
        if(!hands[i]){s+="null";return;}
        XrHandJointsLocateInfoEXT li{XR_TYPE_HAND_JOINTS_LOCATE_INFO_EXT};li.baseSpace=local;li.time=when;
        std::array<XrHandJointLocationEXT,XR_HAND_JOINT_COUNT_EXT> joints{};
        XrHandJointLocationsEXT out{XR_TYPE_HAND_JOINT_LOCATIONS_EXT};out.jointCount=joints.size();out.jointLocations=joints.data();
        if(XR_FAILED(locateHand(hands[i],&li,&out))||!out.isActive||
           std::any_of(joints.begin(),joints.end(),[](const auto& j){return (j.locationFlags&validPose)!=validPose;})){
            s+="null";return;
        }
        s+='[';
        for(size_t k=0;k<joints.size();k++){
            const auto& j=joints[k];const auto& p=j.pose.position;const auto& q=j.pose.orientation;
            char b[190];snprintf(b,sizeof(b),"%s[%.5f,%.5f,%.5f,%.6f,%.6f,%.6f,%.6f,%.5f]",k?",":"",p.x,p.y,p.z,q.x,q.y,q.z,q.w,j.radius);
            s+=b;
        }
        s+=']';
    }
    void gazeJSON(std::string& s,XrTime when) {
        if(!gazeSpace||!actionsAttached||state!=XR_SESSION_STATE_FOCUSED)return;
        XrActiveActionSet active{actions,XR_NULL_PATH};
        XrActionsSyncInfo sync{XR_TYPE_ACTIONS_SYNC_INFO};sync.countActiveActionSets=1;sync.activeActionSets=&active;
        if(xrSyncActions(session,&sync)!=XR_SUCCESS)return;
        XrActionStateGetInfo get{XR_TYPE_ACTION_STATE_GET_INFO};get.action=gazeAction;
        XrActionStatePose a{XR_TYPE_ACTION_STATE_POSE};
        XrSpaceLocation l{XR_TYPE_SPACE_LOCATION};
        if(XR_SUCCEEDED(xrGetActionStatePose(session,&get,&a))&&a.isActive&&
           XR_SUCCEEDED(xrLocateSpace(gazeSpace,local,when,&l))&&(l.locationFlags&validPose)==validPose){
            s+=",\"gaze\":{";poseJSON(s,l.pose);s+='}';
        }
    }
    void publish(const Eyes& eyes,XrTime when) {
        const jlong id=++nextId;
        char b[170];snprintf(b,sizeof(b),"{\"id\":%lld,\"eyes\":[",(long long)id);std::string s=b;s.reserve(5500);
        for(int i=0;i<2;i++){
            if(i)s+=',';
            s+='{';poseJSON(s,eyes[i].pose);const auto& f=eyes[i].fov;
            snprintf(b,sizeof(b),",\"f\":[%.7f,%.7f,%.7f,%.7f]}",f.angleLeft,f.angleRight,f.angleUp,f.angleDown);s+=b;
        }
        s+="],\"hands\":{\"left\":";handJSON(s,0,when);s+=",\"right\":";handJSON(s,1,when);s+='}';gazeJSON(s,when);s+='}';
        std::lock_guard<std::mutex> lock(tracking);
        poses.push_back({id,eyes});if(poses.size()>360)poses.pop_front();
        packet.swap(s);
    }
    bool updateImage() {
        if(hasListener&&!frameAvailable.exchange(false))return true;
        env->CallVoidMethod(texture,updateTex);
        if(!javaOK(env,"updateTexImage"))return false;
        int64_t stamp=env->CallLongMethod(texture,getTime);
        if(stamp<=0||stamp==lastTimestamp)return true;
        lastTimestamp=stamp;
        env->CallVoidMethod(texture,getMatrix,javaMatrix);
        env->GetFloatArrayRegion(javaMatrix,0,16,matrix);
        if(!javaOK(env,"texture matrix"))return false;
        const int64_t now=nowNs();
        // The virtual display can buffer several images with unrelated compositor
        // timestamps. Read the producer's frame ID from these exact latched pixels.
        glBindFramebuffer(GL_FRAMEBUFFER,stampFbo);glViewport(0,0,32,1);
        glUseProgram(program);glActiveTexture(GL_TEXTURE0);glBindTexture(GL_TEXTURE_EXTERNAL_OES,external);
        glUniformMatrix4fv(uvMatrix,1,GL_FALSE,matrix);glUniform1f(borderUniform,borderFraction);
        glUniform1i(readStamp,1);glDrawArrays(GL_TRIANGLES,0,3);
        unsigned char pixels[32*4]{};
        glReadPixels(0,0,32,1,GL_RGBA,GL_UNSIGNED_BYTE,pixels);
        glUniform1i(readStamp,0);glBindFramebuffer(GL_FRAMEBUFFER,0);
        uint32_t word=0;
        for(unsigned i=0;i<32;i++)if(pixels[4*i]>=128)word|=1u<<i;
        uint32_t token=(word>>7)&0x1fffff,check=(token^(token>>7)^(token>>14)^0x57)&127;
        if((word>>28)!=0xa || (word&127)!=check){
            hasDisplayed=false;
            if(++invalidFrames<=3)INFO("waiting for marked game image word=%08x",word);
            return true;
        }
        std::lock_guard<std::mutex> lock(tracking);
        auto source=std::find_if(poses.rbegin(),poses.rend(),[token](const Snapshot& p){return (p.id&0xfffff)==(token>>1);});
        if(source==poses.rend()){hasDisplayed=false;return true;}
        displayed=*source;displayed.room=(token&1)!=0;
        if(!hasDisplayed)firstAckAt=now;
        if(++matchedFrames==1||matchedFrames%180==0)INFO("pixel/pose match count=%d source=%lld latest=%lld room=%d",matchedFrames,(long long)displayed.id,(long long)nextId,displayed.room);
        hasDisplayed=true;
        return true;
    }
    void sampleEye(int index) {
        auto& t=eye[index];unsigned hash=2166136261u;
        int lo[]={255,255,255},hi[]={0,0,0},alphaLo=255,alphaHi=0;
        for(int y:{1,2,3})for(int x:{1,2,3}){
            unsigned char c[4]{};
            glReadPixels(x*t.w/4,y*t.h/4,1,1,GL_RGBA,GL_UNSIGNED_BYTE,c);
            alphaLo=std::min(alphaLo,int(c[3]));alphaHi=std::max(alphaHi,int(c[3]));
            for(int k=0;k<3;k++){lo[k]=std::min(lo[k],int(c[k]));hi[k]=std::max(hi[k],int(c[k]));hash=(hash^c[k])*16777619u;}
        }
        if(glGetError()==GL_NO_ERROR&&std::max({hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]})>4){
            INFO("nonuniform swapchain eye=%d id=%lld size=%dx%d samples=9 rgbMin=%d,%d,%d rgbMax=%d,%d,%d hash=%08x",
                index,(long long)displayed.id,t.w,t.h,lo[0],lo[1],lo[2],hi[0],hi[1],hi[2],hash);
            if(displayed.room)INFO("desk coverage eye=%d min=%d max=%d",index,alphaLo,alphaHi);
            t.evidence=!displayed.room||(alphaLo<8&&alphaHi>245);
        }
    }
    bool blit(int index,bool probe) {
        auto& t=eye[index];XrSwapchainImageAcquireInfo ac{XR_TYPE_SWAPCHAIN_IMAGE_ACQUIRE_INFO};uint32_t n=0;
        if(!xrOK(xrAcquireSwapchainImage(t.chain,&ac,&n),"acquire eye image"))return false;
        XrSwapchainImageWaitInfo wait{XR_TYPE_SWAPCHAIN_IMAGE_WAIT_INFO};wait.timeout=XR_INFINITE_DURATION;
        if(!xrOK(xrWaitSwapchainImage(t.chain,&wait),"wait eye image"))return false;
        glBindFramebuffer(GL_FRAMEBUFFER,fbo);
        glFramebufferTexture2D(GL_FRAMEBUFFER,GL_COLOR_ATTACHMENT0,GL_TEXTURE_2D,t.images[n].image,0);
        bool ready=glCheckFramebufferStatus(GL_FRAMEBUFFER)==GL_FRAMEBUFFER_COMPLETE;
        if(ready){
            glViewport(0,0,t.w,t.h);glUseProgram(program);
            glActiveTexture(GL_TEXTURE0);glBindTexture(GL_TEXTURE_EXTERNAL_OES,external);
            glUniformMatrix4fv(uvMatrix,1,GL_FALSE,matrix);glUniform1f(eyeOffset,.5f*index);glUniform1i(decode,srgb);
            glUniform1i(packedRoom,displayed.room);
            glDrawArrays(GL_TRIANGLES,0,3);
            if(probe&&!t.evidence)sampleEye(index);
            auto error=glGetError();if(error!=GL_NO_ERROR){WARN("eye %d GL %x",index,error);ready=false;}
        } else WARN("incomplete swapchain FBO eye=%d",index);
        glBindFramebuffer(GL_FRAMEBUFFER,0);glFlush();
        XrSwapchainImageReleaseInfo release{XR_TYPE_SWAPCHAIN_IMAGE_RELEASE_INFO};
        return xrOK(xrReleaseSwapchainImage(t.chain,&release),"release eye image")&&ready;
    }
    void setRoom(bool on){
        if(!passthroughExt)return;
        if(on&&!attempted){
            attempted=true;
            auto create=proc<PFN_xrCreatePassthroughFB>(instance,"xrCreatePassthroughFB");
            auto makeLayer=proc<PFN_xrCreatePassthroughLayerFB>(instance,"xrCreatePassthroughLayerFB");
            startRoom=proc<PFN_xrPassthroughStartFB>(instance,"xrPassthroughStartFB");
            pauseRoom=proc<PFN_xrPassthroughPauseFB>(instance,"xrPassthroughPauseFB");
            resumeLayer=proc<PFN_xrPassthroughLayerResumeFB>(instance,"xrPassthroughLayerResumeFB");
            pauseLayer=proc<PFN_xrPassthroughLayerPauseFB>(instance,"xrPassthroughLayerPauseFB");
            destroyRoom=proc<PFN_xrDestroyPassthroughFB>(instance,"xrDestroyPassthroughFB");
            destroyLayer=proc<PFN_xrDestroyPassthroughLayerFB>(instance,"xrDestroyPassthroughLayerFB");
            if(!create||!makeLayer||!startRoom||!pauseRoom||!resumeLayer||!pauseLayer||!destroyRoom||!destroyLayer)return;
            XrPassthroughCreateInfoFB info{XR_TYPE_PASSTHROUGH_CREATE_INFO_FB};
            if(!xrOK(create(session,&info,&passthrough),"create room passthrough"))return;
            XrPassthroughLayerCreateInfoFB li{XR_TYPE_PASSTHROUGH_LAYER_CREATE_INFO_FB};
            li.passthrough=passthrough;li.purpose=XR_PASSTHROUGH_LAYER_PURPOSE_RECONSTRUCTION_FB;
            if(!xrOK(makeLayer(session,&li,&roomLayer),"create room reconstruction"))return;
        }
        if(!roomLayer||on==roomActive)return;
        if(on){
            if(!xrOK(startRoom(passthrough),"start room passthrough"))return;
            roomActive=xrOK(resumeLayer(roomLayer),"resume room layer");
            if(!roomActive)pauseRoom(passthrough);
        }else{
            pauseLayer(roomLayer);pauseRoom(passthrough);roomActive=false;
        }
    }
    bool frame() {
        XrFrameWaitInfo wait{XR_TYPE_FRAME_WAIT_INFO};XrFrameState fs{XR_TYPE_FRAME_STATE};
        if(!xrOK(xrWaitFrame(session,&wait,&fs),"xrWaitFrame"))return false;
        XrFrameBeginInfo begin{XR_TYPE_FRAME_BEGIN_INFO};
        if(!xrOK(xrBeginFrame(session,&begin),"xrBeginFrame"))return false;
        XrFrameEndInfo end{XR_TYPE_FRAME_END_INFO};end.displayTime=fs.predictedDisplayTime;end.environmentBlendMode=blend;
        XrCompositionLayerProjection layer{XR_TYPE_COMPOSITION_LAYER_PROJECTION};layer.space=local;
        std::array<XrCompositionLayerProjectionView,2> pv{{{XR_TYPE_COMPOSITION_LAYER_PROJECTION_VIEW},{XR_TYPE_COMPOSITION_LAYER_PROJECTION_VIEW}}};
        auto base=reinterpret_cast<const XrCompositionLayerBaseHeader*>(&layer);
        XrCompositionLayerPassthroughFB reality{XR_TYPE_COMPOSITION_LAYER_PASSTHROUGH_FB};
        const XrCompositionLayerBaseHeader* layers[2]{};
        bool success=true;
        if(fs.shouldRender&&resumed.load()&&!exiting.load()){
            XrViewLocateInfo locate{XR_TYPE_VIEW_LOCATE_INFO};locate.viewConfigurationType=stereo;locate.displayTime=fs.predictedDisplayTime;locate.space=local;
            XrViewState vs{XR_TYPE_VIEW_STATE};Eyes eyes{{{XR_TYPE_VIEW},{XR_TYPE_VIEW}}};uint32_t count=0;
            const auto valid=XR_VIEW_STATE_POSITION_VALID_BIT|XR_VIEW_STATE_ORIENTATION_VALID_BIT;
            if(XR_SUCCEEDED(xrLocateViews(session,&locate,&vs,2,&count,eyes.data()))&&count==2&&(vs.viewStateFlags&valid)==valid){
                publish(eyes,fs.predictedDisplayTime);
                success=updateImage();
                if(success&&hasDisplayed){
                    const int64_t now=nowNs();
                    bool probe=now-firstAckAt<10000000000LL&&now-lastProbeAt>350000000LL&&!(eye[0].evidence&&eye[1].evidence);
                    if(probe)lastProbeAt=now;
                    for(int i=0;i<2&&success;i++){
                        pv[i].pose=displayed.eyes[i].pose;pv[i].fov=displayed.eyes[i].fov;pv[i].subImage.swapchain=eye[i].chain;
                        pv[i].subImage.imageRect.extent={eye[i].w,eye[i].h};
                        success=blit(i,probe);
                    }
                    if(success){
                        setRoom(displayed.room);
                        layer.viewCount=2;layer.views=pv.data();
                        if(displayed.room){
                            layer.layerFlags=XR_COMPOSITION_LAYER_BLEND_TEXTURE_SOURCE_ALPHA_BIT;
                            if(roomActive){
                                reality.layerHandle=roomLayer;
                                layers[end.layerCount++]=reinterpret_cast<const XrCompositionLayerBaseHeader*>(&reality);
                            }else if(alphaEnvironment)end.environmentBlendMode=XR_ENVIRONMENT_BLEND_MODE_ALPHA_BLEND;
                        }
                        layers[end.layerCount++]=base;end.layers=layers;
                        if(reportedRoom!=int(displayed.room)){
                            INFO("composing room=%d underlay=%d blend=%d layers=%u",displayed.room,roomActive,int(end.environmentBlendMode),end.layerCount);
                            reportedRoom=displayed.room;
                        }
                    }
                }
            } else {
                std::lock_guard<std::mutex> lock(tracking);packet=emptyViews;
            }
        }
        return xrOK(xrEndFrame(session,&end),"xrEndFrame")&&success;
    }
    void invalidate() {
        std::lock_guard<std::mutex> lock(tracking);
        packet=emptyViews;poses.clear();hasDisplayed=false;
    }
    void loop() {
        if(!createInstance()||!createSession())return;
        setupTracking();
        if(!targets()||!shaders()||!startSurface())return;
        while(!exiting.load()){
            XrEventDataBuffer event{XR_TYPE_EVENT_DATA_BUFFER};
            XrResult er;
            while((er=xrPollEvent(instance,&event))==XR_SUCCESS){
                if(event.type==XR_TYPE_EVENT_DATA_INSTANCE_LOSS_PENDING)return;
                if(event.type==XR_TYPE_EVENT_DATA_SESSION_STATE_CHANGED){
                    auto& e=reinterpret_cast<XrEventDataSessionStateChanged&>(event);state=e.state;
                    INFO("session state=%d",int(state));
                    if(state==XR_SESSION_STATE_STOPPING&&running){setRoom(false);reportedRoom=-1;if(!xrOK(xrEndSession(session),"xrEndSession"))return;running=false;invalidate();}
                    if(state==XR_SESSION_STATE_EXITING||state==XR_SESSION_STATE_LOSS_PENDING)return;
                }
                event={XR_TYPE_EVENT_DATA_BUFFER};
            }
            if(XR_FAILED(er)){xrOK(er,"poll events");return;}
            if(state==XR_SESSION_STATE_READY&&!running&&resumed.load()){
                XrSessionBeginInfo b{XR_TYPE_SESSION_BEGIN_INFO};b.primaryViewConfigurationType=stereo;
                if(!xrOK(xrBeginSession(session,&b),"xrBeginSession"))return;
                running=true;
            }
            if(running){if(!frame())return;}
            else std::this_thread::sleep_for(std::chrono::milliseconds(15));
        }
    }
    ~Runtime(){
        invalidate();
        if(surface&&releaseSurface){env->CallVoidMethod(surface,releaseSurface);javaOK(env,"release Surface");}
        if(texture&&releaseTex){env->CallVoidMethod(texture,releaseTex);javaOK(env,"release SurfaceTexture");}
        if(stampTexture)glDeleteTextures(1,&stampTexture);
        if(stampFbo)glDeleteFramebuffers(1,&stampFbo);
        if(fbo)glDeleteFramebuffers(1,&fbo);
        if(external)glDeleteTextures(1,&external);
        if(program)glDeleteProgram(program);
        for(auto& t:eye)if(t.chain)xrDestroySwapchain(t.chain);
        for(auto h:hands)if(h&&destroyHand)destroyHand(h);
        if(gazeSpace)xrDestroySpace(gazeSpace);
        if(local)xrDestroySpace(local);
        if(roomLayer&&destroyLayer)destroyLayer(roomLayer);
        if(passthrough&&destroyRoom)destroyRoom(passthrough);
        if(session)xrDestroySession(session);
        if(actions)xrDestroyActionSet(actions);
        if(instance)xrDestroyInstance(instance);
        if(display!=EGL_NO_DISPLAY){
            eglMakeCurrent(display,EGL_NO_SURFACE,EGL_NO_SURFACE,EGL_NO_CONTEXT);
            if(pbuffer!=EGL_NO_SURFACE)eglDestroySurface(display,pbuffer);
            if(context!=EGL_NO_CONTEXT)eglDestroyContext(display,context);
            eglTerminate(display);eglReleaseThread();
        }
        INFO("XR worker stopped");
    }
};
}

#define TM_JNI(name) Java_app_questant_picotimemachine_MainActivity_##name
extern "C" JNIEXPORT void JNICALL TM_JNI(nativeStart)(JNIEnv* env,jobject activity){
    std::lock_guard<std::mutex> lock(lifecycle);
    if(worker.joinable())return;
    JavaVM* vm=nullptr;env->GetJavaVM(&vm);jobject owner=env->NewGlobalRef(activity);
    if(!owner||!vm)return;
    exiting=false;frameAvailable=false;
    worker=std::thread([vm,owner](){
        JNIEnv* e=nullptr;
        if(vm->AttachCurrentThread(&e,nullptr)!=JNI_OK){WARN("attach worker failed");return;}
        { Runtime runtime{vm,e,owner};runtime.loop(); }
        e->DeleteGlobalRef(owner);
        vm->DetachCurrentThread();
    });
}
extern "C" JNIEXPORT void JNICALL TM_JNI(nativeStop)(JNIEnv*,jobject){
    std::lock_guard<std::mutex> lock(lifecycle);
    exiting=true;
    if(worker.joinable())worker.join();
}
extern "C" JNIEXPORT void JNICALL TM_JNI(nativeSetResumed)(JNIEnv*,jobject,jboolean on){resumed=on==JNI_TRUE;}
extern "C" JNIEXPORT void JNICALL TM_JNI(nativeFrameAvailable)(JNIEnv*,jobject){frameAvailable=true;}
extern "C" JNIEXPORT jstring JNICALL TM_JNI(nativeViews)(JNIEnv* env,jobject){
    std::lock_guard<std::mutex> lock(tracking);return env->NewStringUTF(packet.c_str());
}
