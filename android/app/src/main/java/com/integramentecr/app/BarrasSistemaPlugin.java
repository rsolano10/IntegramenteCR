package com.integramentecr.app;

import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.LayerDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Colores detrás de las barras del sistema (Android). La app queda entre la
// barra de estado y la de navegación (Capacitor le da ese espacio con padding
// en la vista raíz); acá se pinta ese espacio con el color del borde de la
// app que lo toca: arriba el del encabezado, abajo el del menú de pestañas
// (como Instagram o Amazon). Los íconos del sistema van oscuros o claros
// según el color. Lo llama src/lib/barrasSistema.ts. Se registra en MainActivity.
@CapacitorPlugin(name = "BarrasSistema")
public class BarrasSistemaPlugin extends Plugin {

    @PluginMethod
    public void colores(PluginCall call) {
        String arriba = call.getString("arriba");
        String abajo = call.getString("abajo");
        if (arriba == null || abajo == null) {
            call.reject("Faltan los colores.");
            return;
        }
        final int cArriba;
        final int cAbajo;
        try {
            cArriba = Color.parseColor(arriba);
            cAbajo = Color.parseColor(abajo);
        } catch (IllegalArgumentException e) {
            call.reject("Color no válido.");
            return;
        }
        getActivity().runOnUiThread(() -> {
            Window window = getActivity().getWindow();
            View decor = window.getDecorView();
            WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(decor);
            int altoArriba = 0;
            if (insets != null) {
                Insets barras = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
                altoArriba = barras.top;
            }
            LayerDrawable fondo = new LayerDrawable(new Drawable[] { new ColorDrawable(cAbajo), new ColorDrawable(cArriba) });
            fondo.setLayerGravity(1, Gravity.TOP | Gravity.FILL_HORIZONTAL);
            fondo.setLayerHeight(1, Math.max(altoArriba, 1));
            decor.setBackground(fondo);
            // Antes de Android 15 la app no va de borde a borde: las barras
            // tienen color propio.
            if (android.os.Build.VERSION.SDK_INT < 35) {
                window.setStatusBarColor(cArriba);
                window.setNavigationBarColor(cAbajo);
            }

            WindowInsetsControllerCompat control = WindowCompat.getInsetsController(window, decor);
            control.setAppearanceLightStatusBars(esClaro(cArriba));
            control.setAppearanceLightNavigationBars(esClaro(cAbajo));
            call.resolve();
        });
    }

    // Íconos oscuros sobre fondos claros.
    private static boolean esClaro(int c) {
        double l = 0.299 * Color.red(c) + 0.587 * Color.green(c) + 0.114 * Color.blue(c);
        return l > 160;
    }
}
