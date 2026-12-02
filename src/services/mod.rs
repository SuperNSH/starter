//! What the app talks to: everything outside its own memory.
//!
//! - Seams, each one small trait with one local implementation, so the real
//!   library replaces it by editing that one file: `http` (over NSH's
//!   `fetch`), `auth` (a mock provider), `analytics` and `monitoring`
//!   (in-memory sinks). They do not fake the real libraries' depth (no
//!   token refresh): only the calls the app makes. `http` takes a
//!   process-wide override, so tests never reach the network.
//! - `fake_api`: the local backend the Items page (and the demo feed)
//!   reads, with latency, failure, offline and empty switches.
//! - `microphone`: the platform's recorder (`nsh-microphone`).
//! - `secrets`: the platform's secret store (`nsh-secure-storage`), where
//!   the session token lives.
//! - `updater`: the app updating itself (`nsh-updater`), with a fake for
//!   tests.
//! - `system`: keeps the System page off the machine's real controls in
//!   tests.
//! - `telemetry`: the consent gate (off, local, remote) analytics and
//!   monitoring pass, with OTLP/HTTP batching to a collector.
//! - `crash_report`: the panic hook's report files and their upload.
//! - `connectivity`: the optional HTTP reachability probe.
//! - `logging`, `manifest`, `capabilities`, `time`, `id` and `validation`:
//!   the log, what `nsh.json` declares, the engine's clock, ids and input
//!   checks.
//!
//! May import: `error`. Never anything above it.

pub mod analytics;
pub mod auth;
pub mod capabilities;
pub mod connectivity;
pub mod crash_report;
pub mod fake_api;
pub mod http;
pub mod id;
pub mod logging;
pub mod manifest;
pub mod microphone;
pub mod monitoring;
pub mod secrets;
pub mod system;
pub mod telemetry;
pub mod time;
pub mod updater;
pub mod validation;
