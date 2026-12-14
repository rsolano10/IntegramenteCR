package com.integramentecr.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // El widget «Hoy» recibe los datos de la app por este complemento.
        registerPlugin(WidgetHoyPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
