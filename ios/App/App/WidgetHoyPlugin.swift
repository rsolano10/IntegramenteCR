import Capacitor
import WidgetKit

// Complemento propio de la app: la app le pasa lo de la semana
// (src/lib/integracionesNativas.ts) y el widget «Hoy» se vuelve a dibujar.
// Se registra en ViewController.
@objc(WidgetHoyPlugin)
public class WidgetHoyPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetHoyPlugin"
    public let jsName = "WidgetHoy"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "guardar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "borrar", returnType: CAPPluginReturnPromise)
    ]

    @objc func guardar(_ call: CAPPluginCall) {
        guard let datos = call.getString("datos") else {
            call.reject("Faltan los datos.")
            return
        }
        HoyCompartido.guardar(datos)
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    // Al cerrar sesión: el widget vuelve a «Abrí la app».
    @objc func borrar(_ call: CAPPluginCall) {
        HoyCompartido.guardar(nil)
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}
