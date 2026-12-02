//! `collab-server [port]`: the relay on 127.0.0.1 (port 8787 unless given
//! or set in `COLLAB_PORT`). `COLLAB_HOST=0.0.0.0` exposes it to the LAN;
//! `COLLAB_TOKEN` then makes every client connect with `?token=<it>`.

#[tokio::main]
async fn main() {
    let port = std::env::args()
        .nth(1)
        .or_else(|| std::env::var("COLLAB_PORT").ok())
        .unwrap_or_else(|| "8787".into());
    let host = std::env::var("COLLAB_HOST").unwrap_or_else(|_| "127.0.0.1".into());
    let listener = tokio::net::TcpListener::bind(format!("{host}:{port}"))
        .await
        .unwrap_or_else(|e| panic!("cannot listen on {host}:{port}: {e}"));
    println!("collab-server listening on ws://{host}:{port}/room/<name>");
    let limits = collab_server::Limits {
        token: std::env::var("COLLAB_TOKEN").ok().filter(|t| !t.is_empty()),
        ..collab_server::Limits::default()
    };
    collab_server::serve_with(listener, limits).await;
}
