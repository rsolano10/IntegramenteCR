import Foundation

// Lo que la app deja para el widget «Hoy» y para Siri («¿Qué me toca
// hoy?»), en el espacio que comparten la app y el widget (App Group). Los
// textos ya vienen armados desde la app (src/lib/hoyNativo.ts): acá solo
// se elige el día. Este archivo está en los dos destinos (App y HoyWidget).
struct DatosHoy: Decodable {
    struct Siguiente: Decodable {
        let titulo: String
        let horaTexto: String?
        let persona: String?
        let enlace: String
    }

    struct Dia: Decodable {
        let siguiente: Siguiente?
        let pendientes: Int
        let total: Int
        let pie: String
        let frase: String
    }

    let version: Int
    let hasta: String
    let inicio: String
    let dias: [String: Dia]
}

enum HoyCompartido {
    static let grupo = "group.com.integramentecr.app"
    private static let clave = "hoy"

    static func guardar(_ texto: String?) {
        let datos = UserDefaults(suiteName: grupo)
        if let texto = texto {
            datos?.set(texto, forKey: clave)
        } else {
            datos?.removeObject(forKey: clave)
        }
    }

    static func leer() -> DatosHoy? {
        guard let texto = UserDefaults(suiteName: grupo)?.string(forKey: clave), let datos = texto.data(using: .utf8) else { return nil }
        return try? JSONDecoder().decode(DatosHoy.self, from: datos)
    }

    // AAAA-MM-DD con la hora del teléfono (igual que la app).
    static func claveDia(_ fecha: Date) -> String {
        let c = Calendar.current.dateComponents([.year, .month, .day], from: fecha)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }

    // Lo de ese día; nil si no se sabe (no hay sesión, o pasó la semana
    // que la app conocía sin que se abriera).
    static func dia(_ datos: DatosHoy?, _ fecha: Date) -> DatosHoy.Dia? {
        datos?.dias[claveDia(fecha)]
    }
}
