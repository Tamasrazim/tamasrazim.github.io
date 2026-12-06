#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;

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

#[tauri::command]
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
        ScreenEdge::Right => screen_x.saturating_add(width).saturating_sub(size).saturating_add(offset),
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

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![runtime_info, calculate_bubble_snap])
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
    }

    #[test]
    fn snaps_to_right_edge() {
        let target = calculate_bubble_snap(1800, 420, 0, 0, 1920, 1080, 56, 0.75, 40);
        assert_eq!(target.edge, ScreenEdge::Right);
        assert_eq!(target.x, 1906);
    }

    #[test]
    fn clamps_bubble_to_vertical_work_area() {
        let target = calculate_bubble_snap(40, 1040, 0, 0, 1920, 1080, 56, 0.0, 40);
        assert_eq!(target.y, 984);
    }

    #[test]
    fn clamps_tuck_ratio() {
        let target = calculate_bubble_snap(40, 100, 0, 0, 1920, 1080, 56, 2.0, 40);
        assert_eq!(target.x, -53);
    }
}
