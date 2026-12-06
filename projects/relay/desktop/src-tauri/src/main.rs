#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;
use tauri::{
    webview::WebviewWindowBuilder, AppHandle, Manager, PhysicalPosition, Position, WebviewUrl, WebviewWindow,
};

const BUBBLE_DIAMETER_LOGICAL: f64 = 84.0;
const BUBBLE_TUCK_RATIO: f64 = 0.75;
const BUBBLE_VERTICAL_MARGIN_LOGICAL: f64 = 12.0;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct RuntimeInfo {
    product: &'static str,
    version: &'static str,
    platform: &'static str,
    native_bubbles_ready: bool,
}

#[tauri::command]
fn runtime_info() -> RuntimeInfo {
    RuntimeInfo {
        product: "RELAY",
        version: env!("CARGO_PKG_VERSION"),
        platform: std::env::consts::OS,
        native_bubbles_ready: false,
    }
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
enum ScreenEdge {
    Left,
    Right,
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
struct BubbleSnapTarget {
    x: i32,
    y: i32,
    edge: ScreenEdge,
    tucked: bool,
}

fn calculate_bubble_snap(
    x: i32,
    y: i32,
    screen_x: i32,
    screen_y: i32,
    screen_width: i32,
    screen_height: i32,
    bubble_size: i32,
    tuck_ratio: f64,
    bottom_margin: i32,
) -> BubbleSnapTarget {
    let width = screen_width.max(1);
    let height = screen_height.max(1);
    let size = bubble_size.clamp(24, 256);
    let ratio = tuck_ratio.clamp(0.0, 0.95);
    let midpoint = screen_x.saturating_add(width / 2);
    let edge = if x.saturating_add(size / 2) < midpoint {
        ScreenEdge::Left
    } else {
        ScreenEdge::Right
    };

    let offset = (size as f64 * ratio).round() as i32;
    let target_x = match edge {
        ScreenEdge::Left => screen_x.saturating_sub(offset),
        ScreenEdge::Right => screen_x
            .saturating_add(width)
            .saturating_sub(size)
            .saturating_add(offset),
    };

    let min_y = screen_y;
    let max_y = screen_y
        .saturating_add(height)
        .saturating_sub(size)
        .saturating_sub(bottom_margin.max(0))
        .max(min_y);

    BubbleSnapTarget {
        x: target_x,
        y: y.clamp(min_y, max_y),
        edge,
        tucked: ratio > 0.0,
    }
}

fn can_control_bubble(caller_label: &str, target_label: &str) -> bool {
    caller_label == "main" || caller_label == target_label
}

fn bubble_window_label(account_id: &str) -> Result<String, String> {
    if account_id.is_empty()
        || account_id.len() > 48
        || !account_id
            .chars()
            .all(|character| character.is_ascii_alphanumeric() || character == '-' || character == '_')
    {
        return Err("Account ID must be 1–48 ASCII letters, numbers, hyphens, or underscores.".into());
    }

    Ok(format!("bubble-{account_id}"))
}

fn move_bubble_to_edge(
    app: &AppHandle,
    label: &str,
    tuck_ratio: f64,
) -> Result<BubbleSnapTarget, String> {
    let bubble_window = app
        .get_webview_window(label)
        .ok_or_else(|| "Bubble window is not open.".to_string())?;

    let primary_monitor = bubble_window
        .primary_monitor()
        .map_err(|error| format!("Could not read primary monitor: {error}"))?;
    let monitor = bubble_window
        .current_monitor()
        .map_err(|error| format!("Could not read bubble monitor: {error}"))?
        .or(primary_monitor)
        .ok_or_else(|| "No monitor is available for bubble positioning.".to_string())?;

    let position = bubble_window
        .outer_position()
        .map_err(|error| format!("Could not read bubble position: {error}"))?;
    let size = bubble_window
        .outer_size()
        .map_err(|error| format!("Could not read bubble size: {error}"))?;
    let work_area = monitor.work_area();
    let bottom_margin = (BUBBLE_VERTICAL_MARGIN_LOGICAL * monitor.scale_factor()).round() as i32;

    let target = calculate_bubble_snap(
        position.x,
        position.y,
        work_area.position.x,
        work_area.position.y,
        work_area.size.width as i32,
        work_area.size.height as i32,
        size.width.max(size.height) as i32,
        tuck_ratio,
        bottom_margin,
    );

    bubble_window
        .set_position(Position::Physical(PhysicalPosition::new(target.x, target.y)))
        .map_err(|error| format!("Could not reposition bubble: {error}"))?;

    Ok(target)
}

#[tauri::command]
async fn create_bubble(app: AppHandle, window: WebviewWindow, account_id: String) -> Result<String, String> {
    if window.label() != "main" {
        return Err("Only the RELAY dashboard can create bubble windows.".into());
    }
    let label = bubble_window_label(&account_id)?;

    if let Some(existing) = app.get_webview_window(&label) {
        existing.show().map_err(|error| format!("Could not show existing bubble: {error}"))?;
        return Ok(label);
    }

    let primary_monitor = app
        .primary_monitor()
        .map_err(|error| format!("Could not read primary monitor: {error}"))?;
    let monitor = match primary_monitor {
        Some(monitor) => Some(monitor),
        None => app
            .available_monitors()
            .map_err(|error| format!("Could not enumerate monitors: {error}"))?
            .into_iter()
            .next(),
    };

    let builder = WebviewWindowBuilder::new(
        &app,
        &label,
        WebviewUrl::App("bubble.html".into()),
    )
    .title("RELAY Chat Head")
    .inner_size(BUBBLE_DIAMETER_LOGICAL, BUBBLE_DIAMETER_LOGICAL)
    .resizable(false)
    .decorations(false)
    .transparent(true)
    .always_on_top(true)
    .skip_taskbar(true)
    .focusable(true)
    .focused(false)
    .shadow(false)
    .visible(false);

    let builder = if cfg!(target_os = "windows") {
        builder.no_redirection_bitmap(true)
    } else {
        builder
    };

    let bubble_window = builder
        .build()
        .map_err(|error| format!("Could not create bubble window: {error}"))?;

    if let Some(monitor) = monitor {
        let work_area = monitor.work_area();
        let scale = monitor.scale_factor().max(0.5);
        let diameter = (BUBBLE_DIAMETER_LOGICAL * scale).round() as i32;
        let margin = (22.0 * scale).round() as i32;
        let bottom_offset = (180.0 * scale).round() as i32;

        let x = work_area.position.x
            .saturating_add(work_area.size.width as i32)
            .saturating_sub(diameter)
            .saturating_sub(margin);
        let y = work_area.position.y
            .saturating_add(work_area.size.height as i32)
            .saturating_sub(diameter)
            .saturating_sub(bottom_offset);

        bubble_window
            .set_position(Position::Physical(PhysicalPosition::new(x, y)))
            .map_err(|error| format!("Could not position bubble: {error}"))?;
    } else {
        bubble_window.center().map_err(|error| format!("Could not center bubble: {error}"))?;
    }

    bubble_window.show().map_err(|error| format!("Could not show bubble: {error}"))?;
    Ok(label)
}

#[tauri::command]
fn dock_bubble(app: AppHandle, window: WebviewWindow, account_id: String) -> Result<BubbleSnapTarget, String> {
    let label = bubble_window_label(&account_id)?;
    if !can_control_bubble(window.label(), &label) {
        return Err("A bubble can only dock itself; the dashboard can manage all bubbles.".into());
    }

    move_bubble_to_edge(&app, &label, BUBBLE_TUCK_RATIO)
}

#[tauri::command]
fn reveal_bubble(app: AppHandle, window: WebviewWindow, account_id: String) -> Result<BubbleSnapTarget, String> {
    let label = bubble_window_label(&account_id)?;
    if !can_control_bubble(window.label(), &label) {
        return Err("A bubble can only reveal itself; the dashboard can manage all bubbles.".into());
    }

    move_bubble_to_edge(&app, &label, 0.0)
}

#[tauri::command]
fn close_bubble(app: AppHandle, window: WebviewWindow, account_id: String) -> Result<(), String> {
    let label = bubble_window_label(&account_id)?;
    if !can_control_bubble(window.label(), &label) {
        return Err("A bubble can only close itself; the dashboard can manage all bubbles.".into());
    }
    if let Some(window) = app.get_webview_window(&label) {
        window.close().map_err(|error| format!("Could not close bubble: {error}"))?;
    }
    Ok(())
}

#[tauri::command]
fn focus_dashboard(app: AppHandle, caller: WebviewWindow) -> Result<(), String> {
    if caller.label() != "main" && !caller.label().starts_with("bubble-") {
        return Err("Only RELAY windows can focus the dashboard.".into());
    }
    let window = app
        .get_webview_window("main")
        .ok_or_else(|| "The RELAY dashboard window is not available.".to_string())?;

    window.show().map_err(|error| format!("Could not show dashboard: {error}"))?;
    window.set_focus().map_err(|error| format!("Could not focus dashboard: {error}"))?;
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            runtime_info,
            create_bubble,
            dock_bubble,
            reveal_bubble,
            close_bubble,
            focus_dashboard
        ])
        .run(tauri::generate_context!())
        .expect("failed to run RELAY");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn snaps_to_left_edge_and_preserves_vertical_position() {
        let target = calculate_bubble_snap(40, 420, 0, 0, 1920, 1080, 56, 0.75, 40);
        assert_eq!(target.edge, ScreenEdge::Left);
        assert_eq!(target.x, -42);
        assert_eq!(target.y, 420);
        assert!(target.tucked);
    }

    #[test]
    fn snaps_to_right_edge() {
        let target = calculate_bubble_snap(1800, 420, 0, 0, 1920, 1080, 56, 0.75, 40);
        assert_eq!(target.edge, ScreenEdge::Right);
        assert_eq!(target.x, 1906);
        assert!(target.tucked);
    }

    #[test]
    fn reveal_positions_bubble_fully_on_its_existing_edge() {
        let left = calculate_bubble_snap(-40, 420, 0, 0, 1920, 1080, 56, 0.0, 40);
        let right = calculate_bubble_snap(1900, 420, 0, 0, 1920, 1080, 56, 0.0, 40);

        assert_eq!(left.edge, ScreenEdge::Left);
        assert_eq!(left.x, 0);
        assert!(!left.tucked);
        assert_eq!(right.edge, ScreenEdge::Right);
        assert_eq!(right.x, 1864);
        assert!(!right.tucked);
    }

    #[test]
    fn respects_negative_monitor_origins_and_work_area_bounds() {
        let target = calculate_bubble_snap(-1900, 900, -1920, -100, 1920, 900, 56, 0.75, 40);
        assert_eq!(target.edge, ScreenEdge::Left);
        assert_eq!(target.x, -1962);
        assert_eq!(target.y, 704);
    }

    #[test]
    fn clamps_tuck_ratio_and_rejects_invalid_window_labels() {
        let target = calculate_bubble_snap(40, 100, 0, 0, 1920, 1080, 56, 2.0, 40);
        assert_eq!(target.x, -53);

        assert!(bubble_window_label("telegram-primary").is_ok());
        assert!(bubble_window_label("a".repeat(49).as_str()).is_err());
        assert!(bubble_window_label("telegram/primary").is_err());
        assert!(bubble_window_label("").is_err());
    }

    #[test]
    fn bubble_controls_are_scoped_to_the_calling_window() {
        assert!(can_control_bubble("main", "bubble-telegram-primary"));
        assert!(can_control_bubble("bubble-telegram-primary", "bubble-telegram-primary"));
        assert!(!can_control_bubble("bubble-whatsapp-primary", "bubble-telegram-primary"));
        assert!(!can_control_bubble("unknown-window", "bubble-telegram-primary"));
    }
}
