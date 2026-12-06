#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[allow(dead_code)]
mod telegram;

use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf, sync::Mutex};
use tauri::{
    webview::WebviewWindowBuilder, AppHandle, Emitter, Manager, LogicalSize, Monitor, PhysicalPosition, Position, Size, State, WebviewUrl, WebviewWindow,
};

const BUBBLE_VERTICAL_MARGIN_LOGICAL: f64 = 12.0;
const PREFERENCES_SCHEMA_VERSION: u32 = 1;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
enum ScreenEdge {
    Left,
    Right,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase", default)]
struct BubblePreferences {
    bubble_size_logical_px: u16,
    tuck_ratio: f64,
    auto_tuck_enabled: bool,
    auto_tuck_delay_ms: u16,
    preferred_edge: ScreenEdge,
}

impl Default for BubblePreferences {
    fn default() -> Self {
        Self {
            bubble_size_logical_px: 84,
            tuck_ratio: 0.75,
            auto_tuck_enabled: true,
            auto_tuck_delay_ms: 850,
            preferred_edge: ScreenEdge::Right,
        }
    }
}

impl BubblePreferences {
    fn normalized(self) -> Self {
        let defaults = Self::default();
        Self {
            bubble_size_logical_px: self.bubble_size_logical_px.clamp(64, 112),
            tuck_ratio: if self.tuck_ratio.is_finite() {
                self.tuck_ratio.clamp(0.5, 0.9)
            } else {
                defaults.tuck_ratio
            },
            auto_tuck_enabled: self.auto_tuck_enabled,
            auto_tuck_delay_ms: self.auto_tuck_delay_ms.clamp(300, 3000),
            preferred_edge: self.preferred_edge,
        }
    }
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PreferencesFile {
    schema_version: u32,
    bubble: BubblePreferences,
}

impl Default for PreferencesFile {
    fn default() -> Self {
        Self {
            schema_version: PREFERENCES_SCHEMA_VERSION,
            bubble: BubblePreferences::default(),
        }
    }
}

fn preferences_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let directory = app
        .path()
        .app_config_dir()
        .map_err(|error| format!("Could not resolve RELAY config directory: {error}"))?;
    Ok(directory.join("preferences.json"))
}

fn load_bubble_preferences(app: &AppHandle) -> Result<BubblePreferences, String> {
    let path = preferences_file_path(app)?;
    let contents = match fs::read_to_string(&path) {
        Ok(contents) => contents,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            return Ok(BubblePreferences::default());
        }
        Err(error) => return Err(format!("Could not read RELAY preferences: {error}")),
    };

    let stored: PreferencesFile = serde_json::from_str(&contents)
        .map_err(|error| format!("RELAY preferences are invalid JSON: {error}"))?;
    if stored.schema_version > PREFERENCES_SCHEMA_VERSION {
        return Err("RELAY preferences were written by a newer application version.".into());
    }

    Ok(stored.bubble.normalized())
}

fn persist_bubble_preferences(app: &AppHandle, preferences: BubblePreferences) -> Result<(), String> {
    let path = preferences_file_path(app)?;
    let directory = path
        .parent()
        .ok_or_else(|| "Could not resolve RELAY preferences directory.".to_string())?;
    fs::create_dir_all(directory)
        .map_err(|error| format!("Could not create RELAY config directory: {error}"))?;

    let stored = PreferencesFile {
        schema_version: PREFERENCES_SCHEMA_VERSION,
        bubble: preferences.normalized(),
    };
    let contents = serde_json::to_vec_pretty(&stored)
        .map_err(|error| format!("Could not encode RELAY preferences: {error}"))?;
    let temporary_path = directory.join("preferences.json.tmp");
    let backup_path = directory.join("preferences.json.bak");

    fs::write(&temporary_path, contents)
        .map_err(|error| format!("Could not write RELAY preferences: {error}"))?;

    if path.exists() {
        if backup_path.exists() {
            fs::remove_file(&backup_path)
                .map_err(|error| format!("Could not clear old preferences backup: {error}"))?;
        }
        fs::rename(&path, &backup_path)
            .map_err(|error| format!("Could not stage existing preferences: {error}"))?;
        if let Err(error) = fs::rename(&temporary_path, &path) {
            let _ = fs::rename(&backup_path, &path);
            let _ = fs::remove_file(&temporary_path);
            return Err(format!("Could not replace RELAY preferences: {error}"));
        }
        let _ = fs::remove_file(&backup_path);
    } else {
        fs::rename(&temporary_path, &path)
            .map_err(|error| format!("Could not finalize RELAY preferences: {error}"))?;
    }

    Ok(())
}

fn apply_bubble_size_to_open_windows(app: &AppHandle, size: u16) -> Result<(), String> {
    for (label, window) in app.webview_windows() {
        if label.starts_with("bubble-") {
            window
                .set_size(Size::Logical(LogicalSize::new(size as f64, size as f64)))
                .map_err(|error| format!("Could not resize {label}: {error}"))?;
        }
    }
    Ok(())
}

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
struct BubbleSnapTarget {
    x: i32,
    y: i32,
    edge: ScreenEdge,
    tucked: bool,
}

#[derive(Debug, Clone, Copy)]
struct BubbleGeometry {
    x: i32,
    y: i32,
    screen_x: i32,
    screen_y: i32,
    screen_width: i32,
    screen_height: i32,
    bubble_size: i32,
    bottom_margin: i32,
    scale_factor: f64,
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

fn is_tucked_position(x: i32, screen_x: i32, screen_width: i32, bubble_size: i32) -> bool {
    let fully_visible_right = screen_x
        .saturating_add(screen_width.max(1))
        .saturating_sub(bubble_size.max(1));
    x < screen_x || x > fully_visible_right
}

fn is_near_screen_edge(
    x: i32,
    screen_x: i32,
    screen_width: i32,
    bubble_size: i32,
    threshold: i32,
) -> bool {
    let left_limit = screen_x.saturating_add(threshold.max(0));
    let right_visible_limit = screen_x
        .saturating_add(screen_width.max(1))
        .saturating_sub(bubble_size.max(1))
        .saturating_sub(threshold.max(0));

    x <= left_limit || x >= right_visible_limit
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

fn read_bubble_geometry(app: &AppHandle, label: &str) -> Result<(WebviewWindow, BubbleGeometry), String> {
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
    let scale_factor = monitor.scale_factor().max(0.5);

    Ok((
        bubble_window,
        BubbleGeometry {
            x: position.x,
            y: position.y,
            screen_x: work_area.position.x,
            screen_y: work_area.position.y,
            screen_width: work_area.size.width as i32,
            screen_height: work_area.size.height as i32,
            bubble_size: size.width.max(size.height) as i32,
            bottom_margin: (BUBBLE_VERTICAL_MARGIN_LOGICAL * scale_factor).round() as i32,
            scale_factor,
        },
    ))
}

fn move_bubble_to_edge(
    app: &AppHandle,
    label: &str,
    tuck_ratio: f64,
) -> Result<BubbleSnapTarget, String> {
    let (bubble_window, geometry) = read_bubble_geometry(app, label)?;
    let target = calculate_bubble_snap(
        geometry.x,
        geometry.y,
        geometry.screen_x,
        geometry.screen_y,
        geometry.screen_width,
        geometry.screen_height,
        geometry.bubble_size,
        tuck_ratio,
        geometry.bottom_margin,
    );

    bubble_window
        .set_position(Position::Physical(PhysicalPosition::new(target.x, target.y)))
        .map_err(|error| format!("Could not reposition bubble: {error}"))?;

    Ok(target)
}


#[derive(Debug, Clone, Copy)]
struct BubbleOccupancy {
    x: i32,
    y: i32,
    width: i32,
    height: i32,
}

fn bubble_rectangles_overlap(
    x: i32,
    y: i32,
    size: i32,
    gap: i32,
    occupied: &[BubbleOccupancy],
) -> bool {
    let candidate_right = x.saturating_add(size);
    let candidate_bottom = y.saturating_add(size);
    let clearance = gap.max(0);

    occupied.iter().any(|rect| {
        x < rect.x.saturating_add(rect.width).saturating_add(clearance)
            && candidate_right.saturating_add(clearance) > rect.x
            && y < rect.y.saturating_add(rect.height).saturating_add(clearance)
            && candidate_bottom.saturating_add(clearance) > rect.y
    })
}

fn find_free_bubble_y(
    x: i32,
    preferred_y: i32,
    min_y: i32,
    max_y: i32,
    size: i32,
    gap: i32,
    occupied: &[BubbleOccupancy],
) -> Option<i32> {
    let step = size.saturating_add(gap.max(0)).max(1);
    let mut y = preferred_y.clamp(min_y, max_y);

    while y >= min_y {
        if !bubble_rectangles_overlap(x, y, size, gap, occupied) {
            return Some(y);
        }
        let next_y = y.saturating_sub(step);
        if next_y == y {
            break;
        }
        y = next_y;
    }

    let mut y = preferred_y.saturating_add(step);
    while y <= max_y {
        if !bubble_rectangles_overlap(x, y, size, gap, occupied) {
            return Some(y);
        }
        let next_y = y.saturating_add(step);
        if next_y == y {
            break;
        }
        y = next_y;
    }

    None
}

fn collect_occupied_bubbles(
    app: &AppHandle,
    target_monitor: &Monitor,
    excluded_label: &str,
) -> Vec<BubbleOccupancy> {
    let target_origin = target_monitor.position();
    let mut occupied = Vec::new();

    for (label, window) in app.webview_windows() {
        if !label.starts_with("bubble-") || label == excluded_label {
            continue;
        }

        let same_monitor = window
            .current_monitor()
            .ok()
            .flatten()
            .map(|monitor| monitor.position() == target_origin)
            .unwrap_or(false);
        if !same_monitor {
            continue;
        }

        let (Ok(position), Ok(size)) = (window.outer_position(), window.outer_size()) else {
            continue;
        };

        occupied.push(BubbleOccupancy {
            x: position.x,
            y: position.y,
            width: size.width as i32,
            height: size.height as i32,
        });
    }

    occupied
}

fn choose_bubble_spawn_position(
    screen_x: i32,
    screen_y: i32,
    screen_width: i32,
    screen_height: i32,
    bubble_size: i32,
    scale_factor: f64,
    preferred_edge: ScreenEdge,
    occupied: &[BubbleOccupancy],
) -> Option<PhysicalPosition<i32>> {
    let scale = scale_factor.max(0.5);
    let size = bubble_size.clamp(24, 256);
    let gap = (12.0 * scale).round() as i32;
    let side_margin = (22.0 * scale).round() as i32;
    let vertical_margin = (12.0 * scale).round() as i32;
    let min_y = screen_y.saturating_add(vertical_margin);
    let max_y = screen_y
        .saturating_add(screen_height.max(1))
        .saturating_sub(size)
        .saturating_sub(vertical_margin)
        .max(min_y);
    let preferred_y = screen_y
        .saturating_add(screen_height.max(1))
        .saturating_sub(size)
        .saturating_sub((180.0 * scale).round() as i32)
        .clamp(min_y, max_y);
    let right_x = screen_x
        .saturating_add(screen_width.max(1))
        .saturating_sub(size)
        .saturating_sub(side_margin);
    let left_x = screen_x.saturating_add(side_margin);

    let edge_order = match preferred_edge {
        ScreenEdge::Right => [right_x, left_x],
        ScreenEdge::Left => [left_x, right_x],
    };

    for x in edge_order {
        if let Some(y) = find_free_bubble_y(x, preferred_y, min_y, max_y, size, gap, occupied) {
            return Some(PhysicalPosition::new(x, y));
        }
    }

    None
}


fn calculate_expanded_bubble_position(
    screen_x: i32,
    screen_y: i32,
    screen_width: i32,
    screen_height: i32,
    current_x: i32,
    current_y: i32,
    current_bubble_size: i32,
    expanded_width: i32,
    expanded_height: i32,
    margin: i32,
) -> (ScreenEdge, PhysicalPosition<i32>) {
    let width = screen_width.max(1);
    let height = screen_height.max(1);
    let midpoint = screen_x.saturating_add(width / 2);
    let edge = if current_x.saturating_add(current_bubble_size / 2) < midpoint {
        ScreenEdge::Left
    } else {
        ScreenEdge::Right
    };

    let horizontal_margin = margin.max(0);
    let x = match edge {
        ScreenEdge::Left => screen_x.saturating_add(horizontal_margin),
        ScreenEdge::Right => screen_x
            .saturating_add(width)
            .saturating_sub(expanded_width.max(1))
            .saturating_sub(horizontal_margin),
    };

    let min_y = screen_y.saturating_add(horizontal_margin);
    let max_y = screen_y
        .saturating_add(height)
        .saturating_sub(expanded_height.max(1))
        .saturating_sub(horizontal_margin)
        .max(min_y);
    let y = current_y.clamp(min_y, max_y);

    (edge, PhysicalPosition::new(x, y))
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

    let preferences = load_bubble_preferences(&app)?;
    let bubble_size = preferences.bubble_size_logical_px as f64;

    // Resolve monitor placement before allocating a native window. If no slot is
    // available, fail without leaving a hidden, registered WebView behind.
    let spawn_position = if let Some(target_monitor) = monitor.as_ref() {
        let work_area = target_monitor.work_area();
        let scale = target_monitor.scale_factor().max(0.5);
        let diameter = (bubble_size * scale).round() as i32;
        let occupied = collect_occupied_bubbles(&app, target_monitor, &label);
        let spawn = choose_bubble_spawn_position(
            work_area.position.x,
            work_area.position.y,
            work_area.size.width as i32,
            work_area.size.height as i32,
            diameter,
            scale,
            preferences.preferred_edge,
            &occupied,
        )
        .ok_or_else(|| "No free bubble slot is available on this monitor. Move or close an existing bubble, or use another display.".to_string())?;
        Some(spawn)
    } else {
        None
    };

    let builder = WebviewWindowBuilder::new(
        &app,
        &label,
        WebviewUrl::App("bubble.html".into()),
    )
    .title("RELAY Chat Head")
    .inner_size(bubble_size, bubble_size)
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

    let position_result = if let Some(position) = spawn_position {
        bubble_window.set_position(Position::Physical(position))
    } else {
        bubble_window.center()
    };
    if let Err(error) = position_result {
        let _ = bubble_window.close();
        return Err(format!("Could not position bubble: {error}"));
    }

    if let Err(error) = bubble_window.show() {
        let _ = bubble_window.close();
        return Err(format!("Could not show bubble: {error}"));
    }

    Ok(label)
}

#[tauri::command]
fn dock_bubble(app: AppHandle, window: WebviewWindow, account_id: String) -> Result<BubbleSnapTarget, String> {
    let label = bubble_window_label(&account_id)?;
    if !can_control_bubble(window.label(), &label) {
        return Err("A bubble can only dock itself; the dashboard can manage all bubbles.".into());
    }

    let preferences = load_bubble_preferences(&app)?;
    move_bubble_to_edge(&app, &label, preferences.tuck_ratio)
}

#[tauri::command]
fn auto_tuck_bubble(
    app: AppHandle,
    window: WebviewWindow,
    account_id: String,
) -> Result<Option<BubbleSnapTarget>, String> {
    let label = bubble_window_label(&account_id)?;
    if !can_control_bubble(window.label(), &label) {
        return Err("A bubble can only tuck itself; the dashboard can manage all bubbles.".into());
    }

    let preferences = load_bubble_preferences(&app)?;
    if !preferences.auto_tuck_enabled {
        return Ok(None);
    }

    let (_, geometry) = read_bubble_geometry(&app, &label)?;
    let threshold = (preferences.bubble_size_logical_px as f64 * geometry.scale_factor).round() as i32;
    if !is_near_screen_edge(
        geometry.x,
        geometry.screen_x,
        geometry.screen_width,
        geometry.bubble_size,
        threshold,
    ) {
        return Ok(None);
    }

    move_bubble_to_edge(&app, &label, preferences.tuck_ratio).map(Some)
}

#[tauri::command]
fn reveal_bubble(app: AppHandle, window: WebviewWindow, account_id: String) -> Result<BubbleSnapTarget, String> {
    let label = bubble_window_label(&account_id)?;
    if !can_control_bubble(window.label(), &label) {
        return Err("A bubble can only reveal itself; the dashboard can manage all bubbles.".into());
    }

    let (_, geometry) = read_bubble_geometry(&app, &label)?;
    if !is_tucked_position(
        geometry.x,
        geometry.screen_x,
        geometry.screen_width,
        geometry.bubble_size,
    ) {
        let midpoint = geometry.screen_x.saturating_add(geometry.screen_width / 2);
        return Ok(BubbleSnapTarget {
            x: geometry.x,
            y: geometry.y,
            edge: if geometry.x.saturating_add(geometry.bubble_size / 2) < midpoint {
                ScreenEdge::Left
            } else {
                ScreenEdge::Right
            },
            tucked: false,
        });
    }

    move_bubble_to_edge(&app, &label, 0.0)
}


#[tauri::command]
fn set_bubble_expanded(
    app: AppHandle,
    window: WebviewWindow,
    account_id: String,
    expanded: bool,
) -> Result<(), String> {
    let label = bubble_window_label(&account_id)?;
    if !can_control_bubble(window.label(), &label) {
        return Err("A bubble can only resize itself; the dashboard can manage all bubbles.".into());
    }

    let (bubble_window, geometry) = read_bubble_geometry(&app, &label)?;
    let primary_monitor = bubble_window
        .primary_monitor()
        .map_err(|error| format!("Could not read primary monitor: {error}"))?;
    let monitor = bubble_window
        .current_monitor()
        .map_err(|error| format!("Could not read bubble monitor: {error}"))?
        .or(primary_monitor)
        .ok_or_else(|| "No monitor is available for the conversation window.".to_string())?;
    let work_area = monitor.work_area();
    let scale = monitor.scale_factor().max(0.5);
    let margin = (12.0 * scale).round() as i32;

    if expanded {
        let max_width_logical = (work_area.size.width as f64 / scale - 24.0).max(220.0);
        let max_height_logical = (work_area.size.height as f64 / scale - 24.0).max(260.0);
        let width_logical = 380.0_f64.min(max_width_logical);
        let height_logical = 540.0_f64.min(max_height_logical);
        let width_physical = (width_logical * scale).round() as i32;
        let height_physical = (height_logical * scale).round() as i32;

        let (_, position) = calculate_expanded_bubble_position(
            work_area.position.x,
            work_area.position.y,
            work_area.size.width as i32,
            work_area.size.height as i32,
            geometry.x,
            geometry.y,
            geometry.bubble_size,
            width_physical,
            height_physical,
            margin,
        );

        bubble_window
            .set_size(Size::Logical(LogicalSize::new(width_logical, height_logical)))
            .map_err(|error| format!("Could not expand conversation window: {error}"))?;
        bubble_window
            .set_position(Position::Physical(position))
            .map_err(|error| format!("Could not position conversation window: {error}"))?;
    } else {
        let preferences = load_bubble_preferences(&app)?;
        let size_logical = preferences.bubble_size_logical_px as f64;
        let size_physical = (size_logical * scale).round() as i32;
        let target = calculate_bubble_snap(
            geometry.x,
            geometry.y,
            work_area.position.x,
            work_area.position.y,
            work_area.size.width as i32,
            work_area.size.height as i32,
            size_physical,
            preferences.tuck_ratio,
            margin,
        );

        bubble_window
            .set_size(Size::Logical(LogicalSize::new(size_logical, size_logical)))
            .map_err(|error| format!("Could not collapse conversation window: {error}"))?;
        bubble_window
            .set_position(Position::Physical(PhysicalPosition::new(target.x, target.y)))
            .map_err(|error| format!("Could not dock collapsed bubble: {error}"))?;
    }

    Ok(())
}

#[tauri::command]
fn get_bubble_preferences(app: AppHandle, window: WebviewWindow) -> Result<BubblePreferences, String> {
    if window.label() != "main" && !window.label().starts_with("bubble-") {
        return Err("Only RELAY windows can read bubble preferences.".into());
    }

    load_bubble_preferences(&app)
}

#[tauri::command]
fn save_bubble_preferences(
    app: AppHandle,
    window: WebviewWindow,
    preferences: BubblePreferences,
) -> Result<BubblePreferences, String> {
    if window.label() != "main" {
        return Err("Only the RELAY dashboard can change application preferences.".into());
    }

    let normalized = preferences.normalized();
    persist_bubble_preferences(&app, normalized)?;
    apply_bubble_size_to_open_windows(&app, normalized.bubble_size_logical_px)?;
    app.emit("relay://preferences/bubble-updated", normalized)
        .map_err(|error| format!("Could not notify open bubbles about preference changes: {error}"))?;

    Ok(normalized)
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

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct BubbleWindowInfo {
    account_id: String,
    platform_id: String,
    x: i32,
    y: i32,
    width: u32,
    height: u32,
    visible: bool,
    tucked: bool,
}

fn platform_id_from_account_id(account_id: &str) -> &str {
    account_id.split('-').next().filter(|part| !part.is_empty()).unwrap_or("unknown")
}

#[tauri::command]
fn list_bubbles(app: AppHandle, caller: WebviewWindow) -> Result<Vec<BubbleWindowInfo>, String> {
    if caller.label() != "main" {
        return Err("Only the RELAY dashboard can inspect all bubble windows.".into());
    }

    let mut bubbles = Vec::new();
    for (label, bubble) in app.webview_windows() {
        let Some(account_id) = label.strip_prefix("bubble-") else {
            continue;
        };

        let (Ok(position), Ok(size)) = (bubble.outer_position(), bubble.outer_size()) else {
            continue;
        };

        let monitor = bubble.current_monitor().ok().flatten();
        let tucked = monitor
            .as_ref()
            .map(|monitor| {
                let work_area = monitor.work_area();
                is_tucked_position(
                    position.x,
                    work_area.position.x,
                    work_area.size.width as i32,
                    size.width.max(size.height) as i32,
                )
            })
            .unwrap_or(false);

        bubbles.push(BubbleWindowInfo {
            account_id: account_id.to_string(),
            platform_id: platform_id_from_account_id(account_id).to_string(),
            x: position.x,
            y: position.y,
            width: size.width,
            height: size.height,
            visible: bubble.is_visible().unwrap_or(false),
            tucked,
        });
    }

    bubbles.sort_by(|left, right| {
        left.platform_id
            .cmp(&right.platform_id)
            .then_with(|| left.account_id.cmp(&right.account_id))
    });
    Ok(bubbles)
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


#[derive(Default)]
struct TelegramRuntimeState {
    runtime: Mutex<Option<telegram::runtime::TelegramRuntime>>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct TelegramRuntimeStatus {
    runtime_available: bool,
    runtime_loaded: bool,
    expected_filename: String,
}

fn require_dashboard(window: &WebviewWindow) -> Result<(), String> {
    if window.label() == "main" {
        Ok(())
    } else {
        Err("Only the RELAY dashboard can manage provider runtimes.".into())
    }
}

fn telegram_runtime_status_for(
    app: &AppHandle,
    state: &State<'_, TelegramRuntimeState>,
) -> Result<TelegramRuntimeStatus, String> {
    let resource_dir = app.path().resource_dir()
        .map_err(|error| format!("Could not resolve RELAY resource directory: {error}"))?;
    let path = telegram::tdjson::runtime_library_path(&resource_dir);
    let runtime_loaded = state.runtime.lock()
        .map_err(|_| "Telegram runtime state is unavailable.".to_string())?
        .is_some();

    Ok(TelegramRuntimeStatus {
        runtime_available: path.is_file(),
        runtime_loaded,
        expected_filename: path.file_name()
            .and_then(|name| name.to_str())
            .unwrap_or("TDLib runtime")
            .to_string(),
    })
}

#[tauri::command]
fn telegram_runtime_status(
    app: AppHandle,
    window: WebviewWindow,
    state: State<'_, TelegramRuntimeState>,
) -> Result<TelegramRuntimeStatus, String> {
    require_dashboard(&window)?;
    telegram_runtime_status_for(&app, &state)
}

#[tauri::command]
fn telegram_runtime_start(
    app: AppHandle,
    window: WebviewWindow,
    state: State<'_, TelegramRuntimeState>,
) -> Result<TelegramRuntimeStatus, String> {
    require_dashboard(&window)?;
    let resource_dir = app.path().resource_dir()
        .map_err(|error| format!("Could not resolve RELAY resource directory: {error}"))?;
    let path = telegram::tdjson::runtime_library_path(&resource_dir);
    let mut runtime_slot = state.runtime.lock()
        .map_err(|_| "Telegram runtime state is unavailable.".to_string())?;

    if runtime_slot.is_none() {
        if !path.is_file() {
            return Err(format!(
                "TDLib is not installed in this RELAY build. Expected {} in the application resources.",
                path.file_name().and_then(|name| name.to_str()).unwrap_or("the Telegram runtime")
            ));
        }
        *runtime_slot = Some(telegram::runtime::TelegramRuntime::start_with_library_path(path.clone())?);
    }

    drop(runtime_slot);
    telegram_runtime_status_for(&app, &state)
}

#[tauri::command]
fn telegram_runtime_stop(
    app: AppHandle,
    window: WebviewWindow,
    state: State<'_, TelegramRuntimeState>,
) -> Result<TelegramRuntimeStatus, String> {
    require_dashboard(&window)?;
    let runtime = state.runtime.lock()
        .map_err(|_| "Telegram runtime state is unavailable.".to_string())?
        .take();

    if let Some(runtime) = runtime {
        runtime.shutdown()?;
    }
    telegram_runtime_status_for(&app, &state)
}


fn main() {
    tauri::Builder::default()
        .manage(TelegramRuntimeState::default())
        .invoke_handler(tauri::generate_handler![
            runtime_info,
            create_bubble,
            dock_bubble,
            auto_tuck_bubble,
            reveal_bubble,
            set_bubble_expanded,
            get_bubble_preferences,
            save_bubble_preferences,
            close_bubble,
            list_bubbles,
            focus_dashboard,
            telegram_runtime_status,
            telegram_runtime_start,
            telegram_runtime_stop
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
    fn does_not_tuck_a_free_floating_bubble() {
        assert!(!is_near_screen_edge(900, 0, 1920, 84, 84));
        assert!(is_near_screen_edge(22, 0, 1920, 84, 84));
        assert!(is_near_screen_edge(1814, 0, 1920, 84, 84));
        assert!(is_near_screen_edge(-63, 0, 1920, 84, 84));
        assert!(is_near_screen_edge(1899, 0, 1920, 84, 84));
    }

    #[test]
    fn only_reveals_windows_that_are_actually_tucked() {
        assert!(!is_tucked_position(22, 0, 1920, 84));
        assert!(!is_tucked_position(1836, 0, 1920, 84));
        assert!(is_tucked_position(-63, 0, 1920, 84));
        assert!(is_tucked_position(1899, 0, 1920, 84));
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
    fn new_bubbles_choose_an_unoccupied_slot_on_the_same_edge() {
        let occupied = vec![BubbleOccupancy {
            x: 698,
            y: 340,
            width: 84,
            height: 84,
        }];

        let spawn = choose_bubble_spawn_position(0, 0, 800, 600, 84, 1.0, ScreenEdge::Right, &occupied).unwrap();

        assert_eq!(spawn.x, 694);
        assert_eq!(spawn.y, 240);
        assert!(!bubble_rectangles_overlap(spawn.x, spawn.y, 84, 12, &occupied));
    }

    #[test]
    fn layout_uses_left_column_when_right_column_is_full() {
        let occupied = [336, 240, 144, 48, 432]
            .into_iter()
            .map(|y| BubbleOccupancy {
                x: 694,
                y,
                width: 84,
                height: 84,
            })
            .collect::<Vec<_>>();

        let spawn = choose_bubble_spawn_position(0, 0, 800, 600, 84, 1.0, ScreenEdge::Right, &occupied).unwrap();

        assert_eq!(spawn.x, 22);
        assert!(!bubble_rectangles_overlap(spawn.x, spawn.y, 84, 12, &occupied));
    }

    #[test]
    fn layout_honors_preferred_left_edge_when_both_sides_are_free() {
        let spawn = choose_bubble_spawn_position(
            0, 0, 800, 600, 84, 1.0, ScreenEdge::Left, &[]
        ).unwrap();

        assert_eq!(spawn.x, 22);
    }

    #[test]
    fn layout_refuses_to_overlap_when_both_edge_columns_are_full() {
        let occupied = [694, 22]
            .into_iter()
            .flat_map(|x| {
                [336, 240, 144, 48, 432].into_iter().map(move |y| BubbleOccupancy {
                    x,
                    y,
                    width: 84,
                    height: 84,
                })
            })
            .collect::<Vec<_>>();

        assert!(choose_bubble_spawn_position(0, 0, 800, 600, 84, 1.0, ScreenEdge::Right, &occupied).is_none());
    }

    #[test]
    fn bubble_layout_checks_gap_and_actual_rectangle_dimensions() {
        let occupied = vec![BubbleOccupancy {
            x: 100,
            y: 100,
            width: 84,
            height: 84,
        }];

        assert!(bubble_rectangles_overlap(100, 100, 84, 12, &occupied));
        assert!(bubble_rectangles_overlap(195, 100, 84, 12, &occupied));
        assert!(!bubble_rectangles_overlap(196, 100, 84, 12, &occupied));
        assert!(!bubble_rectangles_overlap(196, 100, 84, 11, &occupied));
    }

    #[test]
    fn expanded_conversation_stays_inside_the_work_area_on_the_left() {
        let (edge, position) = calculate_expanded_bubble_position(
            0, 0, 1920, 1080, -60, 400, 84, 380, 540, 12
        );

        assert_eq!(edge, ScreenEdge::Left);
        assert_eq!(position.x, 12);
        assert_eq!(position.y, 400);
    }

    #[test]
    fn expanded_conversation_stays_inside_the_work_area_on_the_right() {
        let (edge, position) = calculate_expanded_bubble_position(
            0, 0, 1920, 1080, 1880, 800, 84, 380, 540, 12
        );

        assert_eq!(edge, ScreenEdge::Right);
        assert_eq!(position.x, 1528);
        assert_eq!(position.y, 528);
    }

    #[test]
    fn old_schema_one_preferences_default_missing_spawn_edge_to_right() {
        let json = r#"{
            "schemaVersion": 1,
            "bubble": {
                "bubbleSizeLogicalPx": 84,
                "tuckRatio": 0.75,
                "autoTuckEnabled": true,
                "autoTuckDelayMs": 850
            }
        }"#;

        let stored: PreferencesFile = serde_json::from_str(json).unwrap();
        assert_eq!(stored.schema_version, 1);
        assert_eq!(stored.bubble.preferred_edge, ScreenEdge::Right);
    }

    #[test]
    fn normalizes_bubble_preferences_to_supported_ranges() {
        let preferences = BubblePreferences {
            bubble_size_logical_px: 200,
            tuck_ratio: 1.4,
            auto_tuck_enabled: false,
            auto_tuck_delay_ms: 9000,
            preferred_edge: ScreenEdge::Left,
        }
        .normalized();

        assert_eq!(preferences.bubble_size_logical_px, 112);
        assert_eq!(preferences.tuck_ratio, 0.9);
        assert!(!preferences.auto_tuck_enabled);
        assert_eq!(preferences.auto_tuck_delay_ms, 3000);
        assert_eq!(preferences.preferred_edge, ScreenEdge::Left);
    }

    #[test]
    fn restores_default_ratio_when_preference_is_not_finite() {
        let preferences = BubblePreferences {
            tuck_ratio: f64::NAN,
            ..BubblePreferences::default()
        }
        .normalized();

        assert_eq!(preferences.tuck_ratio, BubblePreferences::default().tuck_ratio);
    }

    #[test]
    fn platform_id_is_derived_from_the_relay_account_id_prefix() {
        assert_eq!(platform_id_from_account_id("telegram-preview"), "telegram");
        assert_eq!(platform_id_from_account_id("whatsapp-work-2"), "whatsapp");
        assert_eq!(platform_id_from_account_id(""), "unknown");
    }

    #[test]
    fn bubble_controls_are_scoped_to_the_calling_window() {
        assert!(can_control_bubble("main", "bubble-telegram-primary"));
        assert!(can_control_bubble("bubble-telegram-primary", "bubble-telegram-primary"));
        assert!(!can_control_bubble("bubble-whatsapp-primary", "bubble-telegram-primary"));
        assert!(!can_control_bubble("unknown-window", "bubble-telegram-primary"));
    }
}
