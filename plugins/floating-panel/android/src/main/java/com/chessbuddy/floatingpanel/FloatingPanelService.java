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
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.Process;
import android.provider.Settings;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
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
    private TextView statusView;
    private TextView noteView;
    private boolean minimized = false;
    private String lastActivityPackage = "";
    private long lastActivityEventTime = -1L;
    private boolean lastActivityIsResumed = false;
    private WindowManager.LayoutParams params;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable appWatcher = new Runnable() {
        @Override public void run() {
            updateForegroundAppStatus();
            handler.postDelayed(this, POLL_MS);
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        createNotificationChannel();
        startForeground(4107, buildNotification());
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        showPanel();
        handler.post(appWatcher);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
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
        int mode = appOps.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS,
            Process.myUid(), getPackageName());
        return mode == AppOpsManager.MODE_ALLOWED;
    }

    private void updateForegroundAppStatus() {
        if (statusView == null) return;
        if (!hasUsageAccess()) {
            statusView.setText("Ative Acesso ao uso nas configurações do Android.");
            if (noteView != null) noteView.setText("Detecção limitada ao nome do app em primeiro plano.");
            return;
        }
        UsageStatsManager manager = (UsageStatsManager) getSystemService(USAGE_STATS_SERVICE);
        if (manager == null) return;
        long now = System.currentTimeMillis();
        UsageEvents events = manager.queryEvents(now - 60000L, now);
        if (events == null) return;
        UsageEvents.Event event = new UsageEvents.Event();
        int resumedType = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
            ? UsageEvents.Event.ACTIVITY_RESUMED
            : UsageEvents.Event.MOVE_TO_FOREGROUND;
        int pausedType = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
            ? UsageEvents.Event.ACTIVITY_PAUSED
            : UsageEvents.Event.MOVE_TO_BACKGROUND;
        while (events.hasNextEvent()) {
            events.getNextEvent(event);
            int type = event.getEventType();
            long eventTime = event.getTimeStamp();
            if ((type == resumedType || type == pausedType) && eventTime > lastActivityEventTime) {
                lastActivityEventTime = eventTime;
                lastActivityPackage = event.getPackageName();
                lastActivityIsResumed = type == resumedType;
            }
        }
        boolean chessAppForeground = CHESS_PACKAGE.equals(lastActivityPackage) && lastActivityIsResumed;
        if (chessAppForeground) {
            statusView.setText("Chess.com aberto · app em primeiro plano");
            if (noteView != null) noteView.setText("Aplicativo detectado. Nenhuma partida ou jogada é lida.");
        } else {
            statusView.setText("Aguardando Chess.com…");
            if (noteView != null) noteView.setText("Detecção de abertura do app ativa.");
        }
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID, "ChessBuddy em execução", NotificationManager.IMPORTANCE_LOW);
            channel.setDescription("Controles do painel flutuante do ChessBuddy");
            NotificationManager manager = getSystemService(NotificationManager.class);
            manager.createNotificationChannel(channel);
        }
    }

    private Notification buildNotification() {
        Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent pending = launch == null ? null : PendingIntent.getActivity(
            this, 0, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(this, CHANNEL_ID)
            : new Notification.Builder(this);
        builder.setContentTitle("ChessBuddy AI")
            .setContentText("Detecção de aplicativo e painel flutuante ativos")
            .setSmallIcon(android.R.drawable.ic_menu_info_details)
            .setOngoing(true);
        if (pending != null) builder.setContentIntent(pending);
        return builder.build();
    }

    private void showPanel() {
        if (windowManager == null || panel != null) return;
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(14, 10, 14, 10);
        root.setBackgroundColor(Color.rgb(18, 26, 38));

        LinearLayout header = new LinearLayout(this);
        header.setGravity(Gravity.CENTER_VERTICAL);
        TextView title = new TextView(this);
        title.setText("♞  CHESSBUDDY AI");
        title.setTextColor(Color.WHITE);
        title.setTextSize(13);
        title.setPadding(0, 0, 12, 0);
        header.addView(title, new LinearLayout.LayoutParams(0, -2, 1));

        Button minimize = new Button(this);
        minimize.setText("—");
        minimize.setTextSize(12);
        minimize.setMinWidth(42);
        minimize.setOnClickListener(v -> toggleMinimized());
        header.addView(minimize);
        Button close = new Button(this);
        close.setText("×");
        close.setTextSize(14);
        close.setMinWidth(42);
        close.setOnClickListener(v -> stopSelf());
        header.addView(close);
        root.addView(header);

        statusView = new TextView(this);
        statusView.setText("Iniciando detecção…");
        statusView.setTextColor(Color.rgb(140, 220, 175));
        statusView.setTextSize(12);
        statusView.setPadding(2, 10, 2, 4);
        root.addView(statusView);

        noteView = new TextView(this);
        noteView.setText("Detecção de abertura do app.");
        noteView.setTextColor(Color.rgb(190, 202, 218));
        noteView.setTextSize(10);
        noteView.setPadding(2, 3, 2, 2);
        root.addView(noteView);
        panel = root;

        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            : WindowManager.LayoutParams.TYPE_PHONE;
        params = new WindowManager.LayoutParams(
            dp(270), WindowManager.LayoutParams.WRAP_CONTENT, type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT);
        params.gravity = Gravity.TOP | Gravity.END;
        params.x = dp(12);
        params.y = dp(110);
        attachDrag(header);
        windowManager.addView(panel, params);
    }

    private void attachDrag(View handle) {
        handle.setOnTouchListener(new View.OnTouchListener() {
            private int startX, startY;
            private float touchX, touchY;
            @Override public boolean onTouch(View view, MotionEvent event) {
                if (event.getAction() == MotionEvent.ACTION_DOWN) {
                    startX = params.x; startY = params.y;
                    touchX = event.getRawX(); touchY = event.getRawY();
                    return true;
                }
                if (event.getAction() == MotionEvent.ACTION_MOVE) {
                    params.x = startX - (int)(event.getRawX() - touchX);
                    params.y = startY + (int)(event.getRawY() - touchY);
                    if (panel != null) windowManager.updateViewLayout(panel, params);
                    return true;
                }
                return false;
            }
        });
    }

    private void toggleMinimized() {
        if (panel == null) return;
        minimized = !minimized;
        if (minimized) {
            statusView.setVisibility(View.GONE);
            if (noteView != null) noteView.setVisibility(View.GONE);
            params.width = dp(210);
        } else {
            statusView.setVisibility(View.VISIBLE);
            if (noteView != null) noteView.setVisibility(View.VISIBLE);
            params.width = dp(270);
        }
        windowManager.updateViewLayout(panel, params);
    }

    private int dp(int value) {
        return (int)(value * getResources().getDisplayMetrics().density + 0.5f);
    }

    public static boolean updateStatusText(String value) {
        FloatingPanelService current = instance;
        if (current == null) return false;
        current.handler.post(() -> {
            if (current.statusView != null) current.statusView.setText(value);
        });
        return true;
    }

    @Override
    public void onDestroy() {
        instance = null;
        handler.removeCallbacks(appWatcher);
        if (panel != null && windowManager != null) {
            try { windowManager.removeView(panel); } catch (Exception ignored) {}
            panel = null;
        }
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
