import AppIntents

// «Oye Siri, ¿qué me toca hoy en IntegraMente?»: responde sin abrir la
// app, con lo que la app dejó para el widget (HoyCompartido). También
// aparece en Spotlight y en la app Atajos. iOS 16 o más nuevo.
@available(iOS 16.0, *)
struct QueMeTocaHoy: AppIntent {
    static let title: LocalizedStringResource = "¿Qué me toca hoy?"
    static let description = IntentDescription("Las actividades de hoy en IntegraMente en Casa.")
    static let openAppWhenRun = false

    func perform() async throws -> some IntentResult & ProvidesDialog {
        let frase = HoyCompartido.dia(HoyCompartido.leer(), Date())?.frase
            ?? "Abrí IntegraMente una vez para que pueda contarte tus actividades."
        return .result(dialog: IntentDialog(stringLiteral: frase))
    }
}

@available(iOS 16.0, *)
struct AtajosIntegraMente: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: QueMeTocaHoy(),
            phrases: [
                "¿Qué me toca hoy en \(.applicationName)?",
                "Qué me toca hoy en \(.applicationName)",
                "Mis actividades de hoy en \(.applicationName)",
                "¿Qué hay hoy en \(.applicationName)?"
            ],
            shortTitle: "Qué me toca hoy",
            systemImageName: "calendar"
        )
    }
}
