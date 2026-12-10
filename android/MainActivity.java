package app.questant.picotimemachine;
import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.widget.TextView;
public final class MainActivity extends Activity {
    private TextView status;
    private boolean bound;
    private final ServiceConnection link=new ServiceConnection(){
        public void onServiceDisconnected(ComponentName n){}
        public void onServiceConnected(ComponentName n,IBinder b){
            GameService s=((GameService.LocalBinder)b).service();
            new Thread(()->{
                try{
                    int port=s.ready.get();
                    runOnUiThread(()->openGame(port));
                }catch(Exception e){runOnUiThread(()->status.setText("游戏资源启动失败，请退出并重试。"));}
            }).start();
        }
    };
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        status=new TextView(this);status.setGravity(17);status.setTextSize(23);
        status.setText("正在打开旧日时光机…");setContentView(status);
        Intent service=new Intent(this,GameService.class);
        startForegroundService(service);bound=bindService(service,link,BIND_AUTO_CREATE);
    }
    private void openGame(int port){
        if(isFinishing()||isDestroyed())return;
        Intent play=new Intent(Intent.ACTION_VIEW,Uri.parse("http://127.0.0.1:"+port+"/time-machine.html"));
        play.addCategory(Intent.CATEGORY_BROWSABLE);
        try{startActivity(play);finish();}
        catch(ActivityNotFoundException e){status.setText("请先启用 PICO 浏览器，再打开游戏。");stopService(new Intent(this,GameService.class));}
    }
    @Override public void onDestroy(){if(bound)unbindService(link);super.onDestroy();}
}
