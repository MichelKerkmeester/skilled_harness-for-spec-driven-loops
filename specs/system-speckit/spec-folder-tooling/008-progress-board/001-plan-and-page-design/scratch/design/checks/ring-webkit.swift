// Usage: swift ring-webkit.swift <page.html>. Safari's engine, no visible window. A tap must not draw a ring, a key press must.
import WebKit
let app = NSApplication.shared; app.setActivationPolicy(.prohibited)
let v = WKWebView(frame: NSRect(x: 0, y: 0, width: 390, height: 860))
// Focus styles need an active window. This one says it is active and is never put on screen.
class Active: NSWindow { override var isKeyWindow: Bool { true }; override var isMainWindow: Bool { true } }
let win = Active(contentRect: v.frame, styleMask: [.borderless], backing: .buffered, defer: false)
win.contentView = v; win.makeFirstResponder(v)
NotificationCenter.default.post(name: NSWindow.didBecomeKeyNotification, object: win)
let url = URL(string: "file://" + CommandLine.arguments[1] + "#kanban")!
let js = """
const W=()=>new Promise(r=>setTimeout(r,300)),out=[];
const ring=n=>{const e=document.activeElement,s=getComputedStyle(e);out.push(n+': '+e.tagName+' '+e.textContent.slice(0,16)+' ring='+(s.outlineStyle!=='none'&&s.outlineWidth!=='0px')+' focus='+e.matches(':focus'))};
const tap=e=>{e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch'}));e.click()};
const key=()=>document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
const card=document.querySelector('.kcard'),shut=()=>document.querySelector('dialog .btn');
tap(card);await W();ring('tap opens');tap(shut());await W();ring('tap closes');
key();card.click();await W();ring('key opens');key();shut().click();await W();ring('key closes');
return out.join('\\n');
"""
class D: NSObject, WKNavigationDelegate { func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
  w.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { r in print(r); exit(0) } } }
let d = D(); v.navigationDelegate = d
v.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
DispatchQueue.main.asyncAfter(deadline: .now() + 20) { print("timeout"); exit(1) }
app.run()
