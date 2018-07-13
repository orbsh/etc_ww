function wetcd(url="kv/", a="v3beta/", p="ws://localhost:2379/") {
    let s = new WebSocket(p+a+url), l = t => x => console.log(t, x)
    s.onmessage = l('message')
    s.onerror = l('error')
    s.onopen = l('open')
    s.onclose = l('close')
    return s
}