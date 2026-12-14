package com.integramentecr.app;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Complemento propio de la app: la app le pasa lo de la semana
// (src/lib/integracionesNativas.ts) y el widget «Hoy» se vuelve a dibujar.
// Se registra en MainActivity.
@CapacitorPlugin(name = "WidgetHoy")
public class WidgetHoyPlugin extends Plugin {

    @PluginMethod
    public void guardar(PluginCall call) {
        String datos = call.getString("datos");
        if (datos == null) {
            call.reject("Faltan los datos.");
            return;
        }
        HoyWidget.guardar(getContext(), datos);
        call.resolve();
    }

    // Al cerrar sesión: el widget vuelve a «Abrí la app».
    @PluginMethod
    public void borrar(PluginCall call) {
        HoyWidget.guardar(getContext(), null);
        call.resolve();
    }
}
