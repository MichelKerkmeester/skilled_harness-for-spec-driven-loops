import CoreGraphics
import Foundation
import AppKit
// Prints on-screen Chrome window ids and the front app, ten times a second.
var seen=Set<String>()
let end=Date().addingTimeInterval(Double(CommandLine.arguments[1])!)
while Date()<end {
  for w in (CGWindowListCopyWindowInfo([.optionAll],kCGNullWindowID) as! [[String:Any]]) {
    let o=w["kCGWindowOwnerName"] as? String ?? ""; let on=(w["kCGWindowIsOnscreen"] as? Bool) ?? false
    if o.contains("Chrom") && on { seen.insert("window pid \(w["kCGWindowOwnerPID"]!) id \(w["kCGWindowNumber"]!)") }
  }
  seen.insert("front \(NSWorkspace.shared.frontmostApplication?.localizedName ?? "?")")
  RunLoop.current.run(until: Date().addingTimeInterval(0.1))
}
print(seen.sorted().joined(separator:"\n"))
