import SwiftUI

struct SettingsView: View {
  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      Text("Settings")
        .font(.title)
      Text("Manage your account and notifications.")
        .font(.body)
      Button("Save changes") {}
    }
    .padding()
  }
}
