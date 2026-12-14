package com.integramentecr.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // El widget «Hoy» recibe los datos de la app por este complemento.
        registerPlugin(WidgetHoyPlugin.class);
        // Colores detrás de las barras del sistema (BarrasSistemaPlugin).
        registerPlugin(BarrasSistemaPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
