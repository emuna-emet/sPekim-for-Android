package il.haalfasi.spekim;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

/** תזכורות ("שכחת לצאת מהכולל?") – נשמרות גם אחרי הפעלה מחדש של הטלפון. */
public class Reminders extends BroadcastReceiver {
    private static final String CH = "spekim-reminders";

    private static PendingIntent pi(Context c, int id, String title, String text) {
        Intent i = new Intent(c, Reminders.class).setAction("il.haalfasi.spekim.REMIND." + id)
                .putExtra("id", id).putExtra("title", title).putExtra("text", text);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        return PendingIntent.getBroadcast(c, id, i, flags);
    }

    public static void schedule(Context c, int id, long at, String title, String text) {
        c.getSharedPreferences("rem", Context.MODE_PRIVATE).edit()
                .putLong(id + ".at", at).putString(id + ".t", title).putString(id + ".x", text).apply();
        arm(c, id, at, title, text);
    }

    private static void arm(Context c, int id, long at, String title, String text) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent p = pi(c, id, title, text);
        if (Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
        else am.set(AlarmManager.RTC_WAKEUP, at, p);
    }

    public static void cancel(Context c, int id) {
        c.getSharedPreferences("rem", Context.MODE_PRIVATE).edit().remove(id + ".at").remove(id + ".t").remove(id + ".x").apply();
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(pi(c, id, "", ""));
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(id);
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        String a = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(a) || "android.intent.action.MY_PACKAGE_REPLACED".equals(a)) {
            SharedPreferences p = c.getSharedPreferences("rem", Context.MODE_PRIVATE);
            long at = p.getLong("1.at", 0);
            if (at > 0) {
                if (at < System.currentTimeMillis()) at = System.currentTimeMillis() + 60000;
                arm(c, 1, at, p.getString("1.t", ""), p.getString("1.x", ""));
            }
            return;
        }
        int id = intent.getIntExtra("id", 1);
        c.getSharedPreferences("rem", Context.MODE_PRIVATE).edit().remove(id + ".at").apply();
        show(c, id, intent.getStringExtra("title"), intent.getStringExtra("text"));
    }

    private static void show(Context c, int id, String title, String text) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CH) == null) {
            NotificationChannel ch = new NotificationChannel(CH, "תזכורות", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("תזכורת לרשום יציאה מהכולל");
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(c, MainActivity.class).putExtra("kollel", true)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent tap = PendingIntent.getActivity(c, 100 + id, open, flags);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CH) : new Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_notify).setContentTitle(title).setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setContentIntent(tap).setAutoCancel(true);
        if (Build.VERSION.SDK_INT < 26) { b.setPriority(Notification.PRIORITY_HIGH); b.setDefaults(Notification.DEFAULT_ALL); }
        try { nm.notify(id, b.build()); } catch (SecurityException ignored) { }
    }
}
