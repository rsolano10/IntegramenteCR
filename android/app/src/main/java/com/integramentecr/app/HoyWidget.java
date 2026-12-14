package com.integramentecr.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;
import java.util.Calendar;
import java.util.Locale;
import org.json.JSONObject;

// Widget «Hoy»: la próxima actividad del día sin anotar, con su hora y con
// quién, y cuántas quedan. Tocarlo abre la app en esa actividad. Los textos
// ya vienen armados desde la app (src/lib/hoyNativo.ts): acá solo se elige
// el día. Se vuelve a dibujar cuando la app guarda datos y cada hora.
public class HoyWidget extends AppWidgetProvider {

    private static final String PREFS = "widget_hoy";
    private static final String CLAVE = "datos";

    static void guardar(Context context, String datos) {
        SharedPreferences.Editor e = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit();
        if (datos == null) e.remove(CLAVE);
        else e.putString(CLAVE, datos);
        e.apply();
        actualizarTodos(context);
    }

    static void actualizarTodos(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, HoyWidget.class));
        for (int id : ids) dibujar(context, manager, id);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) dibujar(context, manager, id);
    }

    private static String claveDia() {
        Calendar c = Calendar.getInstance();
        return String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }

    private static void dibujar(Context context, AppWidgetManager manager, int id) {
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_hoy);
        String enlace = "integramente://app/login";
        String hora = null, titulo = null, persona = null, pie;

        JSONObject dia = null;
        try {
            String texto = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(CLAVE, null);
            if (texto != null) {
                JSONObject datos = new JSONObject(texto);
                enlace = datos.optString("inicio", enlace);
                dia = datos.getJSONObject("dias").optJSONObject(claveDia());
            }
        } catch (Exception ignorado) {
            dia = null;
        }

        if (dia == null) {
            pie = "Abrí la app para ver tus actividades.";
        } else {
            pie = dia.optString("pie");
            JSONObject s = dia.optJSONObject("siguiente");
            if (s != null) {
                titulo = s.optString("titulo");
                hora = s.isNull("horaTexto") ? null : s.optString("horaTexto");
                persona = s.isNull("persona") ? null : "Con " + s.optString("persona");
                enlace = s.optString("enlace", enlace);
            }
        }

        poner(v, R.id.widget_hora, hora);
        poner(v, R.id.widget_persona, persona);
        if (titulo != null) {
            poner(v, R.id.widget_titulo, titulo);
            poner(v, R.id.widget_pie, pie);
        } else {
            // Sin actividad pendiente: el mensaje va grande.
            poner(v, R.id.widget_titulo, pie);
            poner(v, R.id.widget_pie, null);
        }

        Intent abrir = new Intent(Intent.ACTION_VIEW, Uri.parse(enlace), context, MainActivity.class);
        abrir.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent pi = PendingIntent.getActivity(context, id, abrir, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.widget_raiz, pi);
        manager.updateAppWidget(id, v);
    }

    private static void poner(RemoteViews v, int id, String texto) {
        if (texto == null || texto.isEmpty()) {
            v.setViewVisibility(id, View.GONE);
        } else {
            v.setViewVisibility(id, View.VISIBLE);
            v.setTextViewText(id, texto);
        }
    }
}
