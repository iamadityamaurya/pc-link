#!/usr/bin/env python3
"""Asks the desktop for a screen share (the XDG portal: GNOME, KDE, Wayland or X11) and streams it.

screencast.py PORT   H.264 as RTP to 127.0.0.1:PORT, for WebRTC
The first time, the desktop shows a dialog on the PC. The choice is remembered by a token.
"--test" uses a moving test picture instead of the screen. Ends when stdin closes.
"""
import os, secrets, signal, subprocess, sys
import gi
gi.require_version("Gio", "2.0")
from gi.repository import Gio, GLib
try:
    gi.require_version("GLibUnix", "2.0")
    from gi.repository import GLibUnix
    on_signal = GLibUnix.signal_add
except (ImportError, ValueError, AttributeError):
    on_signal = GLib.unix_signal_add

port = int(sys.argv[1])
STATE = os.path.join(os.environ.get("XDG_STATE_HOME") or os.path.expanduser("~/.local/state"), "pc-link")
TOKEN = os.path.join(STATE, "screen-token")
loop = GLib.MainLoop()
child = None
code = 0


def say(text):
    print(text, file=sys.stderr, flush=True)


def stop(status=0):
    global code
    code = status
    loop.quit()


def pipeline(source):
    return (f"{source} ! queue leaky=downstream max-size-buffers=2 ! videoconvert ! "
            "videorate ! video/x-raw,framerate=30/1 ! videoscale ! video/x-raw,width=1280,height=[2,1280],pixel-aspect-ratio=1/1 ! videoconvert ! video/x-raw,format=I420 ! "
            "x264enc tune=zerolatency speed-preset=veryfast bitrate=3500 key-int-max=45 bframes=0 ! video/x-h264,profile=constrained-baseline ! "
            f"rtph264pay pt=96 ssrc=42 mtu=1180 config-interval=-1 aggregate-mode=zero-latency ! udpsink host=127.0.0.1 port={port} sync=false")


def launch(source, fds=()):
    global child
    child = subprocess.Popen(["gst-launch-1.0", "-q"] + pipeline(source).split(" "), pass_fds=fds, stdin=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    say("streaming")
    GLib.child_watch_add(GLib.PRIORITY_DEFAULT, child.pid, lambda *_: stop(3))


def portal():
    bus = Gio.bus_get_sync(Gio.BusType.SESSION)
    me = bus.get_unique_name()[1:].replace(".", "_")
    cast = Gio.DBusProxy.new_sync(bus, 0, None, "org.freedesktop.portal.Desktop", "/org/freedesktop/portal/desktop", "org.freedesktop.portal.ScreenCast")
    session = None

    def ask(method, args, options, then):
        handle = "pclink" + secrets.token_hex(6)
        options["handle_token"] = GLib.Variant("s", handle)

        def answered(_c, _s, _p, _i, _n, params):
            bus.signal_unsubscribe(sub)
            status, results = params.unpack()
            if status:
                say("denied")
                return stop(2)
            then(results)

        sub = bus.signal_subscribe("org.freedesktop.portal.Desktop", "org.freedesktop.portal.Request", "Response", f"/org/freedesktop/portal/desktop/request/{me}/{handle}", None, 0, answered)
        kinds = {"CreateSession": "(a{sv})", "SelectSources": "(oa{sv})", "Start": "(osa{sv})"}
        cast.call_sync(method, GLib.Variant(kinds[method], (*args, options)), 0, -1, None)

    def created(r):
        nonlocal session
        session = r["session_handle"]
        o = {"types": GLib.Variant("u", 1), "cursor_mode": GLib.Variant("u", 2), "persist_mode": GLib.Variant("u", 2)}
        if os.path.exists(TOKEN):
            o["restore_token"] = GLib.Variant("s", open(TOKEN).read().strip())
        ask("SelectSources", (session,), o, selected)

    def selected(_r):
        say("asking")
        ask("Start", (session, ""), {}, started)

    def started(r):
        if r.get("restore_token"):
            os.makedirs(STATE, mode=0o700, exist_ok=True)
            with open(os.open(TOKEN, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as f:
                f.write(r["restore_token"])
        node = r["streams"][0][0]
        res, fds = cast.call_with_unix_fd_list_sync("OpenPipeWireRemote", GLib.Variant("(oa{sv})", (session, {})), 0, -1, None, None)
        fd = fds.get(res.unpack()[0])
        os.set_inheritable(fd, True)
        launch(f"pipewiresrc fd={fd} path={node} do-timestamp=true keepalive-time=500", (fd,))

    ask("CreateSession", (), {"session_handle_token": GLib.Variant("s", "pclink" + secrets.token_hex(6))}, created)


GLib.io_add_watch(sys.stdin.fileno(), GLib.IO_HUP | GLib.IO_IN, lambda *_: (stop(), False)[1])
for s in (signal.SIGTERM, signal.SIGINT):
    on_signal(GLib.PRIORITY_HIGH, s, lambda: (stop(), False)[1])
try:
    if "--test" in sys.argv:
        launch("videotestsrc is-live=true pattern=ball ! video/x-raw,width=1920,height=1080")
    else:
        portal()
    loop.run()
except GLib.Error as e:
    say("error " + e.message)
    code = 4
finally:
    if child and child.poll() is None:
        child.terminate()
sys.exit(code)
