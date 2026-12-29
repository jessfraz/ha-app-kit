//! Installation evidence reported by a Home Assistant companion.
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use std::time::{Duration, Instant};

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum BackupStatus {
    Complete,
    AppOnly,
    Missing,
    Outdated,
    #[default]
    Unavailable,
    Standalone,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct BackupReport {
    pub status: BackupStatus,
    /// Unix seconds recorded by Supervisor.
    pub last_backup: Option<i64>,
}

/// A heartbeat establishes presence for three minutes after receipt, even if
/// the host's wall clock changes in the meantime.
pub fn heartbeat_is_current(received_at: Instant) -> bool {
    received_at.elapsed() < Duration::from_secs(180)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn three_minute_old_heartbeat_has_expired() {
        let received = Instant::now();
        assert!(heartbeat_is_current(received));
        assert!(!heartbeat_is_current(received - Duration::from_secs(180)));
    }

    #[test]
    fn backup_report_uses_the_dropshot_definition_path() {
        let schema = serde_json::to_value(schemars::schema_for!(BackupReport)).unwrap();
        let reference = schema["properties"]["status"]["$ref"].as_str().unwrap();
        assert_eq!(reference, "#/definitions/BackupStatus");
        let status = schema
            .pointer(reference.strip_prefix('#').unwrap())
            .unwrap();
        let values = status["enum"].as_array().unwrap();
        assert!(values.contains(&serde_json::json!("app_only")));
    }

    #[test]
    fn backup_report_keeps_the_companion_wire_format() {
        for json in [
            r#"{"status":"complete","last_backup":1730000000}"#,
            r#"{"status":"app_only","last_backup":1730000000}"#,
            r#"{"status":"outdated","last_backup":1730000000}"#,
            r#"{"status":"missing","last_backup":null}"#,
            r#"{"status":"unavailable","last_backup":null}"#,
            r#"{"status":"standalone","last_backup":null}"#,
        ] {
            let report: BackupReport = serde_json::from_str(json).unwrap();
            assert_eq!(serde_json::to_string(&report).unwrap(), json);
        }
    }
}
