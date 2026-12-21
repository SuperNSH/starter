import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';

const APP_IDS = ['com.example.nshstarter'];
const RADIUS = 30;
const CORNER = 12;

const RoundedCorners = GObject.registerClass(
  class NshRoundedCorners extends Shell.GLSLEffect {
    vfunc_build_pipeline() {
      this.add_glsl_snippet(
        Shell.SnippetHook.FRAGMENT,
        'uniform vec2 size; const float corner = ' + CORNER.toFixed(1) + ';',
        `vec2 edge = abs(cogl_tex_coord_in[0].xy * size - size * 0.5) - size * 0.5 + corner;
         cogl_color_out *= clamp(corner + 0.5 - length(max(edge, 0.0)), 0.0, 1.0);`,
        false,
      );
    }
    shape(width, height) {
      this.set_uniform_float(this.get_uniform_location('size'), 2, [width, height]);
      this.queue_repaint();
    }
  },
);

class Backdrop {
  constructor(actor) {
    this.actor = actor;
    this.window = actor.meta_window;
    this.behind = new Map();
    this.corners = new RoundedCorners();
    this.pane = new St.Widget();
    this.pane.add_effect(this.corners);
    this.glass = new St.Widget({ clip_to_allocation: true });
    this.glass.add_effect(new Shell.BlurEffect({ mode: Shell.BlurMode.ACTOR, radius: RADIUS, brightness: 1 }));
    this.scene = new Clutter.Actor();
    this.scene.add_child(new Clutter.Clone({ source: Main.layoutManager._backgroundGroup }));
    this.glass.add_child(this.scene);
    this.pane.add_child(this.glass);
    actor.insert_child_at_index(this.pane, 0);
    this.signals = [
      [this.window, this.window.connect('position-changed', () => this.place())],
      [this.window, this.window.connect('size-changed', () => this.place())],
      [this.window, this.window.connect('notify::fullscreen', () => this.place())],
      [global.display, global.display.connect('restacked', () => this.stack())],
    ];
    this.place();
    this.stack();
  }
  place() {
    const frame = this.window.get_frame_rect();
    const buffer = this.window.get_buffer_rect();
    const square = this.window.get_maximized() !== 0 || this.window.is_fullscreen();
    this.pane.set_position(frame.x - buffer.x, frame.y - buffer.y);
    this.pane.set_size(frame.width, frame.height);
    this.glass.set_size(frame.width, frame.height);
    this.scene.set_position(-frame.x, -frame.y);
    this.corners.enabled = !square;
    this.corners.shape(frame.width, frame.height);
  }
  stack() {
    const windows = global.get_window_actors();
    const below = windows.slice(0, windows.indexOf(this.actor));
    for (const other of this.behind.keys()) if (!below.includes(other)) this.drop(other);
    below.forEach((other, i) => {
      if (!this.behind.has(other)) this.show(other);
      this.scene.set_child_at_index(this.behind.get(other).clone, i + 1);
    });
  }
  show(other) {
    const clone = new Clutter.Clone({ source: other });
    const follow = () => {
      clone.visible = other.visible;
      clone.set_position(other.x, other.y);
      this.pane.queue_redraw();
    };
    // why: Mutter redraws only the changed box, and the blur spreads each change past it.
    const ids = [
      other.connect('damaged', () => this.pane.queue_redraw()),
      other.connect('notify::allocation', follow),
      other.connect('notify::visible', follow),
      other.connect('destroy', () => this.drop(other)),
    ];
    this.behind.set(other, { clone, ids });
    this.scene.add_child(clone);
    follow();
  }
  drop(other) {
    const { clone, ids } = this.behind.get(other);
    for (const id of ids) other.disconnect(id);
    clone.destroy();
    this.behind.delete(other);
  }
  forget() {
    for (const [object, id] of this.signals) object.disconnect(id);
    for (const other of [...this.behind.keys()]) this.drop(other);
  }
}

export default class NshBlur extends Extension {
  enable() {
    this.backdrops = new Map();
    this.mapped = global.window_manager.connect_after('map', (_, actor) => this.add(actor));
    for (const actor of global.get_window_actors()) this.add(actor);
  }
  add(actor) {
    if (!APP_IDS.includes(actor.meta_window.get_wm_class()) || this.backdrops.has(actor)) return;
    const backdrop = new Backdrop(actor);
    const gone = actor.connect('destroy', () => {
      backdrop.forget();
      this.backdrops.delete(actor);
    });
    this.backdrops.set(actor, { backdrop, gone });
  }
  disable() {
    global.window_manager.disconnect(this.mapped);
    for (const [actor, { backdrop, gone }] of this.backdrops) {
      actor.disconnect(gone);
      backdrop.forget();
      backdrop.pane.destroy();
    }
    this.backdrops.clear();
  }
}
