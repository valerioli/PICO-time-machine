package app.questant.picotimemachine;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.*;
import java.util.zip.*;

/** Serves only APK game assets, including seekable video, on the device loopback interface. */
public final class GameServer implements Closeable {
    private final ZipFile apk;
    private final ServerSocket listener;
    private final ThreadPoolExecutor workers = new ThreadPoolExecutor(8,8,0,TimeUnit.SECONDS,new ArrayBlockingQueue<>(64));
    public GameServer(String path) throws IOException {
        apk=new ZipFile(path);
        ServerSocket socket=new ServerSocket();
        InetAddress local=InetAddress.getByName("127.0.0.1");
        try {socket.bind(new InetSocketAddress(local,4187));}
        catch(BindException busy){socket.close();socket=new ServerSocket(0,32,local);}
        listener=socket;
        new Thread(this::accept,"game-loopback").start();
    }
    public int port(){return listener.getLocalPort();}
    private void accept(){
        while(!listener.isClosed())try{
            Socket client=listener.accept();
            try{workers.execute(()->serve(client));}catch(RejectedExecutionException e){client.close();}
        }catch(IOException e){if(listener.isClosed())return;}
    }
    private static String line(InputStream in) throws IOException {
        ByteArrayOutputStream buf=new ByteArrayOutputStream();
        while(buf.size()<8192){
            int b=in.read();if(b<0)throw new EOFException();
            if(b==10)return buf.toString("US-ASCII").trim();
            buf.write(b);
        }
        throw new IOException("Header too long");
    }
    private static String type(String path){
        String ext=path.substring(path.lastIndexOf('.')+1);
        switch(ext){
            case "html":return "text/html; charset=utf-8";
            case "js":case "mjs":return "text/javascript";case "css":return "text/css";
            case "json":return "application/json";case "glb":return "model/gltf-binary";
            case "jpg":return "image/jpeg";case "png":return "image/png";case "webp":return "image/webp";
            case "m4a":return "audio/mp4";case "mp3":return "audio/mpeg";case "wav":return "audio/wav";
            case "mp4":return "video/mp4";default:return "application/octet-stream";
        }
    }
    private static void header(OutputStream out,String status,String extra,long length)throws IOException{
        String h="HTTP/1.1 "+status+"\r\nConnection: close\r\nContent-Length: "+length+"\r\n"+extra+"\r\n";
        out.write(h.getBytes(StandardCharsets.US_ASCII));
    }
    private void serve(Socket socket){
        try(Socket conn=socket){
            conn.setSoTimeout(8000);
            BufferedInputStream in=new BufferedInputStream(conn.getInputStream());
            OutputStream out=conn.getOutputStream();
            String[] req=line(in).split(" ",3);
            if(req.length!=3||!(req[0].equals("GET")||req[0].equals("HEAD"))){header(out,"405 Method Not Allowed","",0);return;}
            String host="",range=null;
            for(int i=0;;i++){
                if(i>60)throw new IOException("Too many headers");
                String h=line(in);if(h.isEmpty())break;
                int k=h.indexOf(':');if(k<=0)continue;
                String name=h.substring(0,k).toLowerCase(Locale.ROOT),value=h.substring(k+1).trim();
                if(name.equals("host"))host=value;
                if(name.equals("range"))range=value;
            }
            if(!host.equals("127.0.0.1:"+port())){header(out,"403 Forbidden","",0);return;}
            String path=req[1].split("\\?",2)[0];if(path.equals("/"))path="/time-machine.html";
            if(path.matches("/_xr/(ready|unsupported|gesture|failed|requesting|session|stereo|desk-both-eyes|ended)")){
                android.util.Log.i("TimeMachineXR",path.substring(5));
                header(out,"204 No Content","Cache-Control: no-store\r\n",0);return;
            }
            if(!path.matches("/[A-Za-z0-9_./-]+")||path.contains("..")){header(out,"404 Not Found","",0);return;}
            ZipEntry entry=apk.getEntry("assets/game"+path);
            if(entry==null||entry.isDirectory()){header(out,"404 Not Found","",0);return;}
            long total=entry.getSize(),start=0,end=total-1;
            String extra="Accept-Ranges: bytes\r\nContent-Type: "+type(path)+"\r\n";
            if(range!=null){
                try{
                    if(!range.matches("bytes=(?:[0-9]+-[0-9]*|-[0-9]+)"))throw new IllegalArgumentException();
                    String[] pair=range.substring(6).split("-",-1);
                    if(pair[0].isEmpty())start=Math.max(0,total-Long.parseLong(pair[1]));
                    else{start=Long.parseLong(pair[0]);if(!pair[1].isEmpty())end=Math.min(end,Long.parseLong(pair[1]));}
                    if(start>end)throw new IllegalArgumentException();
                }catch(IllegalArgumentException bad){header(out,"416 Range Not Satisfiable","Content-Range: bytes */"+total+"\r\n",0);return;}
                extra+="Content-Range: bytes "+start+"-"+end+"/"+total+"\r\n";
            }
            long left=end-start+1;
            header(out,range==null?"200 OK":"206 Partial Content",extra,left);
            if(req[0].equals("HEAD"))return;
            try(InputStream data=apk.getInputStream(entry)){
                while(start>0){long n=data.skip(start);if(n<1){if(data.read()<0)throw new EOFException();n=1;}start-=n;}
                byte[] buf=new byte[65536];
                while(left>0){int n=data.read(buf,0,(int)Math.min(left,buf.length));if(n<0)throw new EOFException();out.write(buf,0,n);left-=n;}
            }
        }catch(IOException ignored){/* Browsers cancel range requests while seeking. */}
    }
    public void close()throws IOException{listener.close();workers.shutdownNow();apk.close();}
}
