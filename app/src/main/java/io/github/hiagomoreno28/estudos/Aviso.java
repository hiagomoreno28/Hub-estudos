package io.github.hiagomoreno28.estudos;

import android.app.*;
import android.content.*;
import org.json.*;

/** Avisos do Pomodoro: tocam na hora certa mesmo com o app fechado ou a tela apagada. */
public class Aviso extends BroadcastReceiver {
  static final String CANAL = "pomodoro";
  static final int MAX = 12;

  static PendingIntent pedido(Context c, int n, Intent i, int modo) {
    return PendingIntent.getBroadcast(c, n, i.setClass(c, Aviso.class), modo | PendingIntent.FLAG_IMMUTABLE);
  }

  /** Troca todos os avisos marcados pelos da lista. Lista vazia só cancela. */
  static void marca(Context c, String lista) throws JSONException {
    AlarmManager am = c.getSystemService(AlarmManager.class);
    JSONArray l = new JSONArray(lista);
    for (int n = 0; n < MAX; n++) {
      PendingIntent velho = pedido(c, n, new Intent(), PendingIntent.FLAG_NO_CREATE);
      if (velho != null) { am.cancel(velho); velho.cancel(); }
      if (n >= l.length()) continue;
      JSONObject a = l.getJSONObject(n);
      PendingIntent p = pedido(c, n, new Intent().putExtra("titulo", a.getString("titulo")).putExtra("texto", a.getString("texto")), PendingIntent.FLAG_UPDATE_CURRENT);
      // despertador: é o único tipo que a economia de bateria não atrasa
      am.setAlarmClock(new AlarmManager.AlarmClockInfo(a.getLong("em"), abre(c)), p);
    }
    if (l.length() > 0) canal(c);
  }

  static PendingIntent abre(Context c) {
    return PendingIntent.getActivity(c, 0, new Intent(c, Principal.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), PendingIntent.FLAG_IMMUTABLE);
  }

  static NotificationManager canal(Context c) {
    NotificationManager nm = c.getSystemService(NotificationManager.class);
    NotificationChannel k = new NotificationChannel(CANAL, "Pomodoro", NotificationManager.IMPORTANCE_HIGH);
    k.setDescription("Fim do foco e fim da pausa");
    k.enableVibration(true);
    k.setVibrationPattern(new long[] {0, 400, 200, 400});
    nm.createNotificationChannel(k);
    return nm;
  }

  @Override public void onReceive(Context c, Intent i) {
    canal(c).notify(1, new Notification.Builder(c, CANAL).setSmallIcon(R.drawable.aviso).setContentTitle(i.getStringExtra("titulo")).setContentText(i.getStringExtra("texto"))
        .setCategory(Notification.CATEGORY_ALARM).setContentIntent(abre(c)).setAutoCancel(true).build());
  }
}
