package app.questant.picotimemachine;
import android.app.*;
import android.content.Intent;
import android.os.*;
import java.util.concurrent.FutureTask;
public final class GameService extends Service {
    private final LocalBinder binder = new LocalBinder();
    final class LocalBinder extends Binder { GameService service() { return GameService.this; } }
    GameServer server;
    FutureTask<Integer> ready;
    @Override public void onCreate() {
        super.onCreate();
        String channel = "playback";
        NotificationManager manager = getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(channel,"游戏运行",NotificationManager.IMPORTANCE_LOW));
        Intent stop = new Intent(this, GameService.class).setAction("stop");
        PendingIntent action = PendingIntent.getService(this,1,stop,PendingIntent.FLAG_IMMUTABLE);
        Notification notice = new Notification.Builder(this,channel).setSmallIcon(android.R.drawable.ic_media_play)
            .setContentTitle("PICO time machine").setContentText("正在提供本机游戏素材").setOngoing(true)
            .addAction(android.R.drawable.ic_media_pause,"结束游戏",action).build();
        startForeground(1,notice);
        ready = new FutureTask<>(()->{
            server = new GameServer(getApplicationInfo().sourceDir);
            return server.port();
        });
        new Thread(ready,"game-start").start();
    }
    @Override public int onStartCommand(Intent i,int flags,int id) {
        if(i!=null && "stop".equals(i.getAction()))stopSelf();
        return START_NOT_STICKY;
    }
    @Override public IBinder onBind(Intent i){return binder;}
    @Override public void onDestroy(){
        final FutureTask<Integer> startup=ready;
        new Thread(()->{try{startup.get();server.close();}catch(Exception ignored){}}).start();
        super.onDestroy();
    }
}
