package com.chessbuddy.floatingpanel;

import android.app.AppOpsManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.Process;
import android.text.InputType;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.TextView;

public class FloatingPanelService extends Service {
    private static volatile FloatingPanelService instance;
    public static final String ACTION_UPDATE = "com.chessbuddy.floatingpanel.UPDATE";
    public static final String EXTRA_STATUS = "status";
    private static final String CHANNEL_ID = "chessbuddy_floating_panel";
    private static final String CHESS_PACKAGE = "com.chess";
    private static final long POLL_MS = 1800L;
    private WindowManager windowManager;
    private View panel;
    private TextView statusView, noteView, depthValue, eloValue, hashValue;
    private EditText fenInput, pgnInput;
    private ScrollView contentScroll;
    private boolean minimized = false;
    private String lastActivityPackage = "";
    private long lastActivityEventTime = -1L;
    private boolean lastActivityIsResumed = false;
    private WindowManager.LayoutParams params;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable appWatcher = new Runnable() {
        @Override public void run() { updateForegroundAppStatus(); handler.postDelayed(this, POLL_MS); }
    };

    @Override public void onCreate() {
        super.onCreate();
        instance = this;
        createNotificationChannel();
        startForeground(4107, buildNotification());
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        showPanel();
        handler.post(appWatcher);
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_UPDATE.equals(intent.getAction())) {
            String value = intent.getStringExtra(EXTRA_STATUS);
            if (statusView != null && value != null) statusView.setText(value);
            return START_STICKY;
        }
        if (panel == null) showPanel();
        return START_STICKY;
    }

    private boolean hasUsageAccess() {
        AppOpsManager appOps = (AppOpsManager) getSystemService(Context.APP_OPS_SERVICE);
        if (appOps == null) return false;
        return appOps.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), getPackageName()) == AppOpsManager.MODE_ALLOWED;
    }

    private void updateForegroundAppStatus() {
        if (statusView == null) return;
        if (!hasUsageAccess()) { statusView.setText("Ative Acesso ao uso nas configurações."); return; }
        UsageStatsManager manager = (UsageStatsManager) getSystemService(USAGE_STATS_SERVICE);
        if (manager == null) return;
        long now = System.currentTimeMillis();
        UsageEvents events = manager.queryEvents(now - 60000L, now);
        if (events == null) return;
        UsageEvents.Event event = new UsageEvents.Event();
        int resumed = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q ? UsageEvents.Event.ACTIVITY_RESUMED : UsageEvents.Event.MOVE_TO_FOREGROUND;
        int paused = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q ? UsageEvents.Event.ACTIVITY_PAUSED : UsageEvents.Event.MOVE_TO_BACKGROUND;
        while (events.hasNextEvent()) {
            events.getNextEvent(event);
            int type = event.getEventType();
            long time = event.getTimeStamp();
            if ((type == resumed || type == paused) && time > lastActivityEventTime) {
                lastActivityEventTime = time;
                lastActivityPackage = event.getPackageName();
                lastActivityIsResumed = type == resumed;
            }
        }
        if (CHESS_PACKAGE.equals(lastActivityPackage) && lastActivityIsResumed) {
            statusView.setText("Chess.com aberto · painel de treino ativo");
            if (noteView != null && noteView.getText().toString().startsWith("Detecção")) noteView.setText("Insira uma FEN ou PGN manualmente para analisar com Stockfish.");
        } else statusView.setText("Aguardando Chess.com…");
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "ChessBuddy em execução", NotificationManager.IMPORTANCE_LOW);
            channel.setDescription("Controles do painel flutuante do ChessBuddy");
            getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }
    }

    private Notification buildNotification() {
        Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent pending = launch == null ? null : PendingIntent.getActivity(this, 0, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O ? new Notification.Builder(this, CHANNEL_ID) : new Notification.Builder(this);
        builder.setContentTitle("ChessBuddy AI").setContentText("Painel de treino flutuante ativo").setSmallIcon(android.R.drawable.ic_menu_info_details).setOngoing(true);
        if (pending != null) builder.setContentIntent(pending);
        return builder.build();
    }

    private TextView text(String value, int size, int color) {
        TextView v = new TextView(this); v.setText(value); v.setTextSize(size); v.setTextColor(color); return v;
    }
    private Button actionButton(String label, Runnable action) {
        Button b = new Button(this); b.setText(label); b.setTextSize(11); b.setAllCaps(false);
        b.setTextColor(Color.WHITE); b.setBackgroundTintList(android.content.res.ColorStateList.valueOf(Color.rgb(35, 105, 190)));
        b.setOnClickListener(v -> action.run()); return b;
    }
    private LinearLayout section() { LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); l.setPadding(dp(9), dp(7), dp(9), dp(7)); l.setBackgroundColor(Color.rgb(27, 38, 53)); LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2); p.topMargin=dp(7); return l; }
    private EditText editor(String hint, int lines) {
        EditText e = new EditText(this); e.setTextColor(Color.WHITE); e.setHintTextColor(Color.LTGRAY); e.setHint(hint);
        e.setTextSize(11); e.setPadding(dp(8),dp(6),dp(8),dp(6)); e.setBackgroundTintList(android.content.res.ColorStateList.valueOf(Color.rgb(95,125,155)));
        e.setSingleLine(lines==1); e.setMinLines(lines); e.setMaxLines(lines); e.setInputType(lines==1?InputType.TYPE_CLASS_TEXT:InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        return e;
    }
    private void showPanel() {
        if (windowManager == null || panel != null) return;
        LinearLayout root = new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL); root.setPadding(dp(10),dp(8),dp(10),dp(8)); root.setBackgroundColor(Color.rgb(15,23,35));
        LinearLayout header = new LinearLayout(this); header.setGravity(Gravity.CENTER_VERTICAL);
        TextView title = text("♞  ChessBuddy AI",14,Color.WHITE); title.setTypeface(null,Typeface.BOLD); title.setPadding(0,0,dp(4),0);
        header.addView(title,new LinearLayout.LayoutParams(0,dp(38),1));
        TextView minimize=control("−"); minimize.setOnClickListener(v->toggleMinimized()); header.addView(minimize,new LinearLayout.LayoutParams(dp(34),dp(34)));
        TextView close=control("×"); close.setOnClickListener(v->stopSelf()); LinearLayout.LayoutParams cp=new LinearLayout.LayoutParams(dp(34),dp(34)); cp.leftMargin=dp(5); header.addView(close,cp);
        root.addView(header); attachDrag(title);
        statusView=text("Preparando Stockfish…",12,Color.rgb(120,220,165)); statusView.setPadding(0,dp(5),0,dp(2)); root.addView(statusView);
        noteView=text("Insira manualmente uma posição ou partida para analisar.",10,Color.LTGRAY); root.addView(noteView);
        contentScroll=new ScrollView(this); LinearLayout content=new LinearLayout(this); content.setOrientation(LinearLayout.VERTICAL);
        LinearLayout fen=section(); fen.addView(text("ANALISAR POSIÇÃO (FEN)",11,Color.rgb(125,190,255)));
        fenInput=editor("Cole a FEN aqui…",2); fen.addView(fenInput);
        fen.addView(actionButton("Analisar posição com Stockfish",()->FloatingPanelPlugin.emitPanelRequest("panelAnalyzeFen",fenInput.getText().toString().trim())));
        content.addView(fen);
        LinearLayout pgn=section(); pgn.addView(text("ANALISAR PARTIDA (PGN)",11,Color.rgb(125,190,255)));
        pgnInput=editor("Cole o PGN da partida concluída…",4); pgn.addView(pgnInput);
        pgn.addView(actionButton("Analisar PGN lance a lance",()->FloatingPanelPlugin.emitPanelRequest("panelAnalyzePgn",pgnInput.getText().toString().trim())));
        content.addView(pgn);
        LinearLayout settings=section(); settings.addView(text("CONFIGURAÇÕES DO STOCKFISH",11,Color.rgb(125,190,255)));
        depthValue=text("Profundidade: 12",10,Color.WHITE); settings.addView(depthValue);
        settings.addView(seek(1,24,12,depthValue,"Profundidade: ","panelDepth"));
        eloValue=text("Força aproximada: 1500 Elo",10,Color.WHITE); settings.addView(eloValue);
        settings.addView(seek(400,2600,1500,eloValue,"Força aproximada: ","panelElo"));
        hashValue=text("Hash: 64 MB",10,Color.WHITE); settings.addView(hashValue);
        settings.addView(seek(16,256,64,hashValue,"Hash: ","panelHash"));
        settings.addView(actionButton("Aplicar configurações",()->FloatingPanelPlugin.emitPanelRequest("panelApplySettings","")));
        content.addView(settings);
        contentScroll.addView(content); root.addView(contentScroll,new LinearLayout.LayoutParams(-1,dp(360)));
        panel=root;
        int type=Build.VERSION.SDK_INT>=Build.VERSION_CODES.O?WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY:WindowManager.LayoutParams.TYPE_PHONE;
        params=new WindowManager.LayoutParams(panelWidth(),WindowManager.LayoutParams.WRAP_CONTENT,type,WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL|WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,PixelFormat.TRANSLUCENT);
        params.gravity=Gravity.TOP|Gravity.END; params.x=dp(8); params.y=dp(75); params.softInputMode=WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE; windowManager.addView(panel,params);
    }
    private SeekBar seek(int min,int max,int value,TextView label,String prefix,String event) {
        SeekBar bar=new SeekBar(this); bar.setMax(max-min); bar.setProgress(value-min);
        bar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
            public void onProgressChanged(SeekBar b,int p,boolean user){int v=p+min; label.setText(prefix+v+(event.equals("panelElo")?" Elo":event.equals("panelHash")?" MB":"")); if(user) FloatingPanelPlugin.emitPanelRequest(event,String.valueOf(v));}
            public void onStartTrackingTouch(SeekBar b){} public void onStopTrackingTouch(SeekBar b){}
        }); return bar;
    }
    private TextView control(String value) { TextView v=text(value,20,Color.WHITE); v.setGravity(Gravity.CENTER); v.setBackgroundColor(Color.rgb(42,54,70)); v.setClickable(true); return v; }
    private int panelWidth(){int available=getResources().getDisplayMetrics().widthPixels-dp(24);return Math.max(dp(250),Math.min(dp(330),available));}
    private void attachDrag(View handle){handle.setOnTouchListener(new View.OnTouchListener(){int sx,sy;float tx,ty;public boolean onTouch(View v,MotionEvent e){if(e.getAction()==MotionEvent.ACTION_DOWN){sx=params.x;sy=params.y;tx=e.getRawX();ty=e.getRawY();return true;}if(e.getAction()==MotionEvent.ACTION_MOVE){params.x=sx-(int)(e.getRawX()-tx);params.y=sy+(int)(e.getRawY()-ty);if(panel!=null)windowManager.updateViewLayout(panel,params);return true;}return false;}});}
    private void toggleMinimized(){if(contentScroll==null)return;minimized=!minimized;contentScroll.setVisibility(minimized?View.GONE:View.VISIBLE);noteView.setVisibility(minimized?View.GONE:View.VISIBLE);params.width=panelWidth();windowManager.updateViewLayout(panel,params);}
    public static boolean updateStatusText(String value){return updatePanelText(value,null);}
    public static boolean updatePanelText(String status,String detail){FloatingPanelService c=instance;if(c==null)return false;c.handler.post(()->{if(c.statusView!=null)c.statusView.setText(status);if(detail!=null&&c.noteView!=null)c.noteView.setText(detail);});return true;}
    private int dp(int value){return (int)(value*getResources().getDisplayMetrics().density+0.5f);}
    @Override public void onDestroy(){instance=null;handler.removeCallbacks(appWatcher);if(panel!=null&&windowManager!=null){try{windowManager.removeView(panel);}catch(Exception ignored){}panel=null;}super.onDestroy();}
    @Override public IBinder onBind(Intent intent){return null;}
}
