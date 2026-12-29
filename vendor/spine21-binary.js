/******************************************************************************
 * Spine Runtimes Software License
 * Version 2.1
 *
 * Copyright (c) 2013, Esoteric Software
 * Direct JS translation of SkeletonBinary.cs (Spine Runtimes 2.1.25):
 * parses Spine 2.1.27 binary .skel into the JSON structure consumed by
 * spine.SkeletonJson (spine-js 2.1.25), so the official JS runtime performs
 * all skeleton/animation construction. No business logic is invented.
 *****************************************************************************/
(function (global) {
  'use strict';
  const spine = global.spine || (global.spine = {});
  const TIMELINE_SCALE = 0, TIMELINE_ROTATE = 1, TIMELINE_TRANSLATE = 2,
        TIMELINE_ATTACHMENT = 3, TIMELINE_COLOR = 4, TIMELINE_FLIPX = 5,
        TIMELINE_FLIPY = 6;
  const CURVE_LINEAR = 0, CURVE_STEPPED = 1, CURVE_BEZIER = 2;
  const decoder = typeof TextDecoder !== 'undefined' ? new TextDecoder('utf-8') : null;

  function hexColor(c) {
    return ('00000000' + (c >>> 0).toString(16)).slice(-8);
  }
  function utf8(bytes) {
    if (decoder) return decoder.decode(new Uint8Array(bytes));
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    return s;
  }

  function SkeletonBinary(buffer, scale) {
    this.bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    this.view = new DataView(this.bytes.buffer, this.bytes.byteOffset, this.bytes.byteLength);
    this.p = 0;
    this.scale = scale == null ? 1 : scale;
  }
  SkeletonBinary.prototype = {
    u8() {
      if (this.p >= this.bytes.length) throw new Error('Unexpected end of .skel at ' + this.p);
      return this.bytes[this.p++];
    },
    s8() { const v = this.u8(); return v > 127 ? v - 256 : v; },
    bool() { return this.u8() !== 0; },
    float() { const v = this.view.getFloat32(this.p, false); this.p += 4; return v; },
    int32() { const v = this.view.getInt32(this.p, false); this.p += 4; return v; },
    varInt(optimizePositive) {
      let b = this.u8(), result = b & 0x7f;
      if (b & 0x80) {
        b = this.u8(); result |= (b & 0x7f) << 7;
        if (b & 0x80) {
          b = this.u8(); result |= (b & 0x7f) << 14;
          if (b & 0x80) {
            b = this.u8(); result |= (b & 0x7f) << 21;
            if (b & 0x80) { b = this.u8(); result |= (b & 0x7f) << 28; }
          }
        }
      }
      return optimizePositive ? result : ((result >> 1) ^ -(result & 1));
    },
    str() {
      const n = this.varInt(true);
      if (n === 0) return null;
      if (n === 1) return '';
      const bytes = this.bytes.subarray(this.p, this.p + n - 1);
      this.p += n - 1;
      return utf8(bytes);
    },
    floatArray(s) {
      const n = this.varInt(true), out = new Array(n);
      for (let i = 0; i < n; i++) out[i] = this.float() * s;
      return out;
    },
    shortArray() {
      const n = this.varInt(true), out = new Array(n);
      for (let i = 0; i < n; i++) out[i] = (this.u8() << 8) + this.u8();
      return out;
    },
    intArray() {
      const n = this.varInt(true), out = new Array(n);
      for (let i = 0; i < n; i++) out[i] = this.varInt(true);
      return out;
    },
    readCurve(frame) {
      switch (this.u8()) {
        case CURVE_STEPPED: return 'stepped';
        case CURVE_BEZIER: return [this.float(), this.float(), this.float(), this.float()];
        default: return undefined;
      }
    },
    readAttachment(name, nonessential) {
      const scale = this.scale;
      const attName = this.str() || name;
      const type = this.u8();
      if (type === 0) { // region
        const path = this.str() || attName;
        const x = this.float() * scale, y = this.float() * scale;
        const scaleX = this.float(), scaleY = this.float(), rotation = this.float();
        const w = this.float() * scale, h = this.float() * scale;
        return { name: attName, type: 'region', path,
          x, y, scaleX, scaleY, rotation, width: w, height: h,
          color: hexColor(this.int32()) };
      }
      if (type === 1) { // boundingbox
        return { name: attName, type: 'boundingbox', vertices: this.floatArray(scale) };
      }
      if (type === 2) { // mesh
        const path = this.str() || attName;
        const uvs = this.floatArray(1), triangles = this.shortArray(), vertices = this.floatArray(scale);
        const color = hexColor(this.int32()), hull = this.varInt(true);
        const out = { name: attName, type: 'mesh', path, uvs, triangles, vertices, color, hull };
        if (nonessential) { out.edges = this.intArray(); out.width = this.float() * scale; out.height = this.float() * scale; }
        return out;
      }
      if (type === 3) { // skinnedmesh
        const path = this.str() || attName;
        const uvs = this.floatArray(1), triangles = this.shortArray();
        const vertexCount = this.varInt(true);
        const vertices = [];
        for (let i = 0; i < vertexCount; i++) {
          const boneCount = this.float() | 0;
          vertices.push(boneCount);
          for (let nn = i + boneCount * 4; i < nn; i += 4) {
            vertices.push(this.float() | 0, this.float(), this.float(), this.float());
          }
        }
        const color = hexColor(this.int32()), hull = this.varInt(true);
        const out = { name: attName, type: 'skinnedmesh', path, uvs, triangles,
          vertices, color, hull };
        if (nonessential) { out.edges = this.intArray(); out.width = this.float() * scale; out.height = this.float() * scale; }
        return out;
      }
      throw new Error('Unknown Spine attachment type ' + type + ' for ' + attName);
    },
    readSkin(skinName, nonessential, slotNames) {
      const slotCount = this.varInt(true);
      if (slotCount === 0) return null;
      const skin = {};
      for (let i = 0; i < slotCount; i++) {
        const slotIndex = this.varInt(true);
        const slotName = slotNames[slotIndex];
        const entry = {};
        for (let ii = 0, nn = this.varInt(true); ii < nn; ii++) {
          const attName = this.str();
          entry[attName] = this.readAttachment(attName, nonessential);
        }
        skin[slotName] = entry;
      }
      return { name: skinName, attachments: skin };
    },
    readAnimation(name, bones, slots, ikNames, skinNames, eventNames) {
      const scale = this.scale;
      const anim = { slots: {}, bones: {}, ik: {}, ffd: {}, drawOrder: [], events: [] };
      // Slot timelines
      for (let i = 0, n = this.varInt(true); i < n; i++) {
        const slotName = slots[this.varInt(true)].name;
        const slotMap = anim.slots[slotName] || (anim.slots[slotName] = {});
        for (let ii = 0, nn = this.varInt(true); ii < nn; ii++) {
          const type = this.u8(), frameCount = this.varInt(true), frames = [];
          if (type === TIMELINE_COLOR) {
            for (let f = 0; f < frameCount; f++) {
              const time = this.float(), color = hexColor(this.int32());
              const frame = { time, color };
              if (f < frameCount - 1) { const c = this.readCurve(f); if (c !== undefined) frame.curve = c; }
              frames.push(frame);
            }
            (slotMap.color || (slotMap.color = [])).push(...frames);
          } else if (type === TIMELINE_ATTACHMENT) {
            for (let f = 0; f < frameCount; f++) frames.push({ time: this.float(), name: this.str() });
            (slotMap.attachment || (slotMap.attachment = [])).push(...frames);
          } else throw new Error('Unknown slot timeline type ' + type);
        }
      }
      // Bone timelines
      for (let i = 0, n = this.varInt(true); i < n; i++) {
        const boneName = bones[this.varInt(true)].name;
        const boneMap = anim.bones[boneName] || (anim.bones[boneName] = {});
        for (let ii = 0, nn = this.varInt(true); ii < nn; ii++) {
          const type = this.u8(), frameCount = this.varInt(true), frames = [];
          const key = type === TIMELINE_ROTATE ? 'rotate'
            : type === TIMELINE_TRANSLATE ? 'translate'
            : type === TIMELINE_SCALE ? 'scale'
            : type === TIMELINE_FLIPX ? 'flipX'
            : type === TIMELINE_FLIPY ? 'flipY' : null;
          if (!key) throw new Error('Unknown bone timeline type ' + type);
          const timelineScale = type === TIMELINE_TRANSLATE ? scale : 1;
          for (let f = 0; f < frameCount; f++) {
            let frame;
            if (key === 'rotate') frame = { time: this.float(), angle: this.float() };
            else if (key === 'translate' || key === 'scale')
              frame = { time: this.float(), x: this.float() * timelineScale, y: this.float() * timelineScale };
            else frame = { time: this.float(), [key === 'flipX' ? 'x' : 'y']: this.bool() };
            if (key !== 'flipX' && key !== 'flipY' && f < frameCount - 1) {
              const c = this.readCurve(f); if (c !== undefined) frame.curve = c;
            }
            frames.push(frame);
          }
          (boneMap[key] || (boneMap[key] = [])).push(...frames);
        }
      }
      // IK timelines
      for (let i = 0, n = this.varInt(true); i < n; i++) {
        const ikName = ikNames[this.varInt(true)];
        const frameCount = this.varInt(true), frames = [];
        for (let f = 0; f < frameCount; f++) {
          const time = this.float(), mix = this.float(), bend = this.s8();
          const frame = { time, mix, bendPositive: bend >= 0 };
          if (f < frameCount - 1) { const c = this.readCurve(f); if (c !== undefined) frame.curve = c; }
          frames.push(frame);
        }
        (anim.ik[ikName] || (anim.ik[ikName] = [])).push(...frames);
      }
      // FFD timelines
      for (let i = 0, n = this.varInt(true); i < n; i++) {
        const skinName = skinNames[this.varInt(true)];
        const skinFfd = anim.ffd[skinName] || (anim.ffd[skinName] = {});
        for (let ii = 0, nn = this.varInt(true); ii < nn; ii++) {
          const slotName = slots[this.varInt(true)].name;
          const slotFfd = skinFfd[slotName] || (skinFfd[slotName] = {});
          for (let iii = 0, nnn = this.varInt(true); iii < nnn; iii++) {
            const attName = this.str();
            const frameCount = this.varInt(true), frames = [];
            for (let f = 0; f < frameCount; f++) {
              const time = this.float();
              const end = this.varInt(true);
              const frame = { time };
              if (end === 0) {
                // no vertices delta: SkeletonJson uses missing "vertices" to reset to bind pose
              } else {
                const start = this.varInt(true);
                const values = new Array(end);
                for (let v = start; v < start + end; v++) values[v - start] = this.float() * scale;
                frame.vertices = values;
                if (start) frame.offset = start;
              }
              if (f < frameCount - 1) { const c = this.readCurve(f); if (c !== undefined) frame.curve = c; }
              frames.push(frame);
            }
            (slotFfd[attName] || (slotFfd[attName] = [])).push(...frames);
          }
        }
      }
      // Draw order timeline
      const drawOrderCount = this.varInt(true);
      for (let i = 0; i < drawOrderCount; i++) {
        const offsetCount = this.varInt(true), offsets = [];
        for (let ii = 0; ii < offsetCount; ii++)
          offsets.push({ slot: slots[this.varInt(true)].name, offset: this.varInt(true) });
        anim.drawOrder.push({ time: this.float(), offsets });
      }
      // Event timeline
      const eventCount = this.varInt(true);
      for (let i = 0; i < eventCount; i++) {
        const time = this.float(), name = eventNames[this.varInt(true)];
        const intVal = this.varInt(false), floatVal = this.float();
        const strVal = this.bool() ? this.str() : undefined;
        anim.events.push({ time, name, int: intVal, float: floatVal, string: strVal });
      }
      return { name, anim };
    },
    readSkeletonData() {
      const scale = this.scale;
      const out = { skeleton: { hash: this.str() || undefined, spine: this.str() || undefined,
        width: this.float(), height: this.float() }, bones: [], ik: [], slots: [], skins: {}, events: {}, animations: {} };
      const nonessential = this.bool();
      if (nonessential) out.skeleton.imagesPath = this.str() || undefined;

      // Bones
      for (let i = 0, n = this.varInt(true); i < n; i++) {
        const name = this.str(), parentIndex = this.varInt(true) - 1;
        const b = { name, parent: parentIndex >= 0 ? out.bones[parentIndex].name : undefined,
          x: this.float() * scale, y: this.float() * scale,
          scaleX: this.float(), scaleY: this.float(), rotation: this.float(),
          length: this.float() * scale,
          flipX: this.bool(), flipY: this.bool(),
          inheritScale: this.bool(), inheritRotation: this.bool() };
        if (nonessential) this.int32(); // bone color
        out.bones.push(b);
      }
      // IK constraints
      for (let i = 0, n = this.varInt(true); i < n; i++) {
        const name = this.str(), bones = [];
        for (let ii = 0, nn = this.varInt(true); ii < nn; ii++) bones.push(out.bones[this.varInt(true)].name);
        out.ik.push({ name, bones, target: out.bones[this.varInt(true)].name,
          mix: this.float(), bendPositive: this.s8() >= 0 });
      }
      // Slots
      for (let i = 0, n = this.varInt(true); i < n; i++) {
        const name = this.str(), bone = out.bones[this.varInt(true)].name;
        const color = hexColor(this.int32());
        out.slots.push({ name, bone, color, attachment: this.str(),
          additive: this.bool() ? 'true' : 'false' });
      }
      // Default skin + named skins
      const skinNames = [], slotNames = out.slots.map(s => s.name);
      const def = this.readSkin('default', nonessential, slotNames);
      if (def) out.skins.default = def.attachments;
      skinNames.push('default'); // C# skins.Add(defaultSkin) keeps index even when null
      for (let i = 0, n = this.varInt(true); i < n; i++) {
        const sn = this.str(), skin = this.readSkin(sn, nonessential, slotNames);
        if (skin) out.skins[sn] = skin.attachments;
        skinNames.push(sn);
      }
      // Events
      const eventNames = [];
      for (let i = 0, n = this.varInt(true); i < n; i++) {
        const en = this.str();
        out.events[en] = { int: this.varInt(false), float: this.float(), string: this.str() };
        eventNames.push(en);
      }
      // Animations
      for (let i = 0, n = this.varInt(true); i < n; i++) {
        const a = this.readAnimation(this.str(), out.bones, out.slots,
          out.ik.map(k => k.name), skinNames, eventNames);
        out.animations[a.name] = a.anim;
      }
      return out;
    }
  };
  spine.SkeletonBinary = SkeletonBinary;
})(typeof window !== 'undefined' ? window : globalThis);
