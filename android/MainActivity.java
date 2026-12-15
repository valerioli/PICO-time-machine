package app.questant.picotimemachine;

import android.app.Activity;
import android.app.Presentation;
import android.content.*;
import android.graphics.Color;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.os.*;
import android.view.*;
import android.webkit.*;

public final class MainActivity extends Activity {
    static { System.loadLibrary("openxr_loader"); System.loadLibrary("time_machine"); }
    private native void nativeStart();
    private native void nativeStop();
    private native void nativeSetResumed(boolean resumed);
    private native String nativeViews();
    private native void nativeFrameAvailable();
    public void watchGameTexture(android.graphics.SurfaceTexture texture){
        texture.setOnFrameAvailableListener(frame->nativeFrameAvailable(),new Handler(Looper.getMainLooper()));
    }
    private boolean bound, closing;
    private int port;
    private VirtualDisplay display;
    private Presentation presentation;
    private WebView game;
    private final ServiceConnection link=new ServiceConnection(){
        public void onServiceDisconnected(ComponentName name){}
        public void onServiceConnected(ComponentName name,IBinder binder){
            GameService service=((GameService.LocalBinder)binder).service();
            new Thread(()->{
                try {
                    int readyPort=service.ready.get();
                    runOnUiThread(()->{port=readyPort;loadGame();});
                } catch(Exception error){android.util.Log.e("TimeMachineNative","Game resources",error);}
            },"memory-assets").start();
        }
    };
    public final class FrameBridge {
        @JavascriptInterface public String views(){return nativeViews();}
        @JavascriptInterface public void exitGame(){
            runOnUiThread(()->{if(!closing&&!isFinishing())finishAndRemoveTask();});
        }
        @JavascriptInterface public void tableReady(){runOnUiThread(()->requestTracking());}
        @JavascriptInterface public boolean captureRequested(){return captureTable;}
        @JavascriptInterface public void tableCapture(String jpeg){
            if(!captureTable||jpeg.length()>1000000)return;
            captureTable=false;
            try(java.io.FileOutputStream stream=new java.io.FileOutputStream(new java.io.File(getExternalFilesDir(null),"desk-stereo.jpg"))){
                stream.write(android.util.Base64.decode(jpeg,android.util.Base64.DEFAULT));
                android.util.Log.i("TimeMachineNative","Saved stereo desk verification frame");
            }catch(java.io.IOException e){android.util.Log.e("TimeMachineNative","Desk verification capture",e);}
        }
    }
    private volatile boolean captureTable;
    private boolean trackingAsked;
    private void requestTracking(){
        if(closing||trackingAsked)return;
        trackingAsked=true;
        java.util.ArrayList<String> ask=new java.util.ArrayList<>();
        for(String name:new String[]{"com.picovr.permission.HAND_TRACKING","com.picovr.permission.EYE_TRACKING"}){
            try {
                android.content.pm.PermissionInfo info=getPackageManager().getPermissionInfo(name,0);
                if(info.getProtection()==android.content.pm.PermissionInfo.PROTECTION_DANGEROUS&&
                    checkSelfPermission(name)!=android.content.pm.PackageManager.PERMISSION_GRANTED)ask.add(name);
            } catch(android.content.pm.PackageManager.NameNotFoundException ignored){}
        }
        if(!ask.isEmpty())requestPermissions(ask.toArray(new String[0]),18);
    }
    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        captureTable=getIntent().getBooleanExtra("verifyTable",false);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        Intent service=new Intent(this,GameService.class);
        startForegroundService(service);
        bound=bindService(service,link,BIND_AUTO_CREATE);
        nativeStart();
    }
    // The native compositor owns the Surface and the two projection swapchains.
    public void onGameSurface(Surface surface,int width,int height){
        runOnUiThread(()->{
            if(closing||display!=null)return;
            display=getSystemService(DisplayManager.class).createVirtualDisplay("Memory stereo renderer",width,height,160,surface,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION|DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY);
            if(display==null){android.util.Log.e("TimeMachineNative","Game display unavailable");return;}
            presentation=new Presentation(this,display.getDisplay());
            presentation.getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN,WindowManager.LayoutParams.FLAG_FULLSCREEN);
            presentation.getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
            game=new WebView(presentation.getContext());
            game.setBackgroundColor(Color.BLACK);
            WebSettings settings=game.getSettings();
            settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);
            settings.setAllowFileAccess(false);settings.setAllowContentAccess(false);
            settings.setMediaPlaybackRequiresUserGesture(false);
            game.addJavascriptInterface(new FrameBridge(),"MemoryDevice");
            game.setWebViewClient(new WebViewClient(){
                @Override public void onPageFinished(WebView view,String url){android.util.Log.i("TimeMachineNative","Offline game document ready");}
                @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){return true;}
                @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
                    android.net.Uri uri=request.getUrl();
                    if("blob".equals(uri.getScheme())||"data".equals(uri.getScheme()))return null;
                    if("http".equals(uri.getScheme())&&"127.0.0.1".equals(uri.getHost())&&port==uri.getPort())return null;
                    return new WebResourceResponse("text/plain","UTF-8",new java.io.ByteArrayInputStream(new byte[0]));
                }
            });
            game.setWebChromeClient(new WebChromeClient(){
                @Override public boolean onConsoleMessage(ConsoleMessage message){
                    if(message.messageLevel()==ConsoleMessage.MessageLevel.ERROR||message.message().startsWith("TimeMachine"))
                        android.util.Log.i("TimeMachineView",message.message()+" @"+message.lineNumber());
                    return true;
                }
            });
            presentation.setContentView(game);presentation.show();
            android.util.Log.i("TimeMachineNative","Game display "+width+"x"+height);
            loadGame();
        });
    }
    private void loadGame(){
        if(!closing&&port>0&&game!=null&&game.getUrl()==null)
            game.loadUrl("http://127.0.0.1:"+port+"/time-machine.html?pico=native");
    }
    @Override public void onResume(){super.onResume();nativeSetResumed(true);}
    @Override public void onPause(){nativeSetResumed(false);super.onPause();}
    @Override public void onDestroy(){
        closing=true;
        if(presentation!=null)presentation.dismiss();
        if(game!=null){game.removeJavascriptInterface("MemoryDevice");game.destroy();}
        if(display!=null)display.release();
        nativeStop();if(bound)unbindService(link);
        stopService(new Intent(this,GameService.class));super.onDestroy();
    }
}
