"""
CHINRIDER – THE LAST DELIVERY
Original Blender 4.0+ Python Vehicle Modeling & GLB Export Pipeline

Generates real, beveled, smooth-shaded PBR .blend source files AND
optimized glTF v2 binary .glb assets for all 12 vehicles:
  1. chinrider_bike.glb   (Hero 200cc with articulated fork_front & wheel_front/wheel_rear)
  2. hatchback.glb        (Indian Urban Hatchback)
  3. sedan.glb            (Indian Sedan)
  4. compact_suv.glb      (Indian Compact SUV)
  5. suv.glb              (Full-Size SUV)
  6. auto_rickshaw.glb    (Green & Yellow 3-Wheeler)
  7. scooter.glb          (Commuter Scooter)
  8. delivery_bike.glb    (Delivery Motorcycle)
  9. city_bus.glb         (Low-Floor City Transit Bus)
 10. ambulance.glb        (Emergency Response Ambulance)
 11. delivery_van.glb     (Small Commercial Delivery Van)
 12. commercial_truck.glb (Urban Light Commercial Truck)

Coordinate convention for Three.js / glTF:
  Blender (X right, Y forward, Z up) -> glTF exporter (+Y up, -Z forward automatically!)
"""

import os
import math
import bpy
import bmesh
from mathutils import Vector, Matrix

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BLEND_DIR = os.path.join(ROOT_DIR, "blender_src")
OUT_DIR = os.path.join(ROOT_DIR, "public", "models")
os.makedirs(BLEND_DIR, exist_ok=True)
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.4, metallic=0.0, coat=0.0, emission=None, emission_strength=0.0, alpha=1.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, alpha)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if "Coat Roughness" in bsdf.inputs:
        bsdf.inputs["Coat Roughness"].default_value = 0.09
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def common_materials():
    return {
        "tire": make_mat("TireRubber", (0.04, 0.045, 0.055), roughness=0.9, metallic=0.04),
        "alloy": make_mat("AlloyRim", (0.68, 0.72, 0.78), roughness=0.24, metallic=0.9),
        "dark_rim": make_mat("DarkAlloy", (0.12, 0.14, 0.17), roughness=0.34, metallic=0.84),
        "disc": make_mat("BrakeDisc", (0.48, 0.51, 0.56), roughness=0.28, metallic=0.92),
        "caliper": make_mat("BrakeCaliper", (0.68, 0.05, 0.08), roughness=0.34, metallic=0.45),
        "trim": make_mat("MatteTrim", (0.06, 0.07, 0.09), roughness=0.72, metallic=0.08),
        "chrome": make_mat("Chrome", (0.82, 0.85, 0.9), roughness=0.14, metallic=0.96),
        "gold": make_mat("GoldAnodized", (0.76, 0.55, 0.14), roughness=0.26, metallic=0.88),
        "glass": make_mat("TintedGlass", (0.06, 0.12, 0.18), roughness=0.07, metallic=0.35, coat=1.0, alpha=0.82),
        "mirror": make_mat("MirrorGlass", (0.78, 0.85, 0.92), roughness=0.05, metallic=0.96),
        "headlight": make_mat("HeadlightLED", (0.98, 0.96, 0.92), roughness=0.1, emission=(1.0, 0.93, 0.78), emission_strength=1.4),
        "taillight": make_mat("TaillightLED", (0.48, 0.02, 0.04), roughness=0.18, emission=(1.0, 0.08, 0.12), emission_strength=1.1),
        "indicator": make_mat("AmberIndicator", (0.5, 0.25, 0.02), roughness=0.25, emission=(1.0, 0.62, 0.0), emission_strength=0.4),
        "plate": make_mat("NumberPlate", (0.9, 0.91, 0.93), roughness=0.45, metallic=0.08),
        "seat": make_mat("LeatherSeat", (0.04, 0.045, 0.05), roughness=0.88, metallic=0.02),
        "bike_red": make_mat("ChinRiderRed", (0.72, 0.04, 0.08), roughness=0.22, metallic=0.55, coat=0.92),
        "silver": make_mat("MetallicSilver", (0.64, 0.68, 0.74), roughness=0.26, metallic=0.78),
        "jacket_red": make_mat("RiderJacketRed", (0.62, 0.04, 0.08), roughness=0.76, metallic=0.04),
        "jacket_black": make_mat("RiderArmorBlack", (0.05, 0.06, 0.08), roughness=0.82, metallic=0.08),
        "helmet": make_mat("HelmetShell", (0.045, 0.05, 0.065), roughness=0.2, metallic=0.5, coat=0.9),
        "visor": make_mat("HelmetVisor", (0.04, 0.09, 0.15), roughness=0.06, metallic=0.92, coat=1.0),
        "auto_green": make_mat("AutoGreen", (0.05, 0.34, 0.15), roughness=0.38, metallic=0.3, coat=0.6),
        "auto_yellow": make_mat("AutoYellow", (0.86, 0.64, 0.08), roughness=0.45, metallic=0.1, coat=0.3),
        "led_board": make_mat("LEDBoard", (1.0, 0.72, 0.15), roughness=0.2, emission=(1.0, 0.68, 0.1), emission_strength=1.5),
        "blue_beacon": make_mat("EmergencyBlue", (0.08, 0.38, 1.0), roughness=0.15, emission=(0.12, 0.45, 1.0), emission_strength=2.2),
        "red_beacon": make_mat("EmergencyRed", (1.0, 0.06, 0.08), roughness=0.15, emission=(1.0, 0.08, 0.12), emission_strength=2.2),
    }


def parent_to(obj, parent):
    obj.parent = parent
    return obj


def set_smooth(obj):
    if obj.type != 'MESH':
        return
    for p in obj.data.polygons:
        p.use_smooth = True


def add_bevel(obj, width=0.025, segments=2):
    mod = obj.modifiers.new(name="Bevel", type='BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(32)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    set_smooth(obj)


def make_box(name, size, loc, mat, rot=(0, 0, 0), bevel=0.02, segments=2, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(scale=True)
    obj.data.materials.append(mat)
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=segments)
    if parent:
        parent_to(obj, parent)
    return obj


def make_cyl(name, radius, depth, loc, mat, rot=(0, 0, 0), verts=20, parent=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    set_smooth(obj)
    if parent:
        parent_to(obj, parent)
    return obj


def make_profile_extrude(name, pts_yz, width, z_offset, mat, bevel=0.06, segments=3, parent=None):
    """Extrude a 2D (Y forward, Z up) side profile symmetrically along X width."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    half = width * 0.5
    v_left = [bm.verts.new((-half, y, z + z_offset)) for (y, z) in pts_yz]
    bm.faces.new(v_left)
    res = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
    verts_ext = [e for e in res["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(width, 0, 0), verts=verts_ext)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=segments)
    else:
        set_smooth(obj)
    if parent:
        parent_to(obj, parent)
    return obj


def make_wheel(name, radius, width, loc, mats, spokes=6, dark=False):
    grp = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(grp)
    grp.location = loc

    # Tire torus rotated to roll around X axis
    bpy.ops.mesh.primitive_torus_add(
        major_segments=28,
        minor_segments=14,
        major_radius=radius - width * 0.28,
        minor_radius=width * 0.34,
        location=(0, 0, 0),
        rotation=(0, math.pi / 2, 0),
    )
    tire = bpy.context.active_object
    tire.name = f"{name}_tire"
    tire.data.materials.append(mats["tire"])
    set_smooth(tire)
    parent_to(tire, grp)

    rim_mat = mats["dark_rim"] if dark else mats["alloy"]
    make_cyl(f"{name}_hub", radius * 0.56, width * 0.62, (0, 0, 0), rim_mat, rot=(0, math.pi / 2, 0), verts=18, parent=grp)
    make_cyl(f"{name}_disc", radius * 0.44, width * 0.72, (0, 0, 0), mats["disc"], rot=(0, math.pi / 2, 0), verts=18, parent=grp)
    make_box(f"{name}_caliper", (width * 0.26, radius * 0.22, radius * 0.22), (width * 0.34, radius * 0.24, radius * 0.18), mats["caliper"], bevel=0.01, parent=grp)

    for i in range(spokes):
        ang = (i / spokes) * math.pi
        make_box(
            f"{name}_spoke_{i}",
            (width * 0.72, max(0.024, radius * 0.12), radius * 1.04),
            (0, 0, 0),
            rim_mat,
            rot=(ang, 0, 0),
            bevel=0.004,
            parent=grp,
        )
    return grp


def add_car_exterior_details(root, width, front_y, rear_y, head_z, tail_z, mirror_z, mirror_y, handle_z, door_ys, mats):
    # Bumpers
    make_box("front_bumper", (width + 0.08, 0.26, 0.22), (0, front_y - 0.02, 0.38), mats["trim"], bevel=0.04, parent=root)
    make_box("rear_bumper", (width + 0.08, 0.26, 0.22), (0, rear_y + 0.02, 0.4), mats["trim"], bevel=0.04, parent=root)
    # Grille & chrome slats
    make_box("front_grille", (width * 0.56, 0.08, 0.24), (0, front_y + 0.02, 0.62), mats["trim"], bevel=0.015, parent=root)
    for i in range(3):
        make_box(f"grille_slat_{i}", (width * 0.5, 0.09, 0.022), (0, front_y + 0.03, 0.55 + i * 0.065), mats["chrome"], bevel=0.004, parent=root)
    # Plates
    make_box("plate_front", (0.48, 0.04, 0.11), (0, front_y + 0.12, 0.38), mats["plate"], bevel=0.005, parent=root)
    make_box("plate_rear", (0.48, 0.04, 0.11), (0, rear_y - 0.12, 0.46), mats["plate"], bevel=0.005, parent=root)

    hx = width * 0.36
    for s in (-1, 1):
        make_box(f"headlight_{s}", (0.32, 0.08, 0.14), (s * hx, front_y + 0.02, head_z), mats["headlight"], bevel=0.015, parent=root)
        make_box(f"taillight_{s}", (0.34, 0.08, 0.13), (s * hx, rear_y - 0.02, tail_z), mats["taillight"], bevel=0.015, parent=root)
        make_box(f"ind_{s}", (0.11, 0.07, 0.08), (s * (hx + 0.2), front_y + 0.01, head_z - 0.02), mats["indicator"], bevel=0.01, parent=root)
        # Wing mirror
        make_box(f"mirror_stalk_{s}", (0.14, 0.06, 0.04), (s * (width * 0.5 + 0.04), mirror_y, mirror_z), mats["trim"], bevel=0.008, parent=root)
        make_box(f"mirror_cap_{s}", (0.14, 0.16, 0.11), (s * (width * 0.5 + 0.13), mirror_y, mirror_z + 0.03), mats["trim"], bevel=0.02, parent=root)
        make_box(f"mirror_glass_{s}", (0.1, 0.02, 0.08), (s * (width * 0.5 + 0.13), mirror_y - 0.08, mirror_z + 0.03), mats["mirror"], bevel=0.002, parent=root)
        # Door handles
        for idx, dy in enumerate(door_ys):
            make_box(f"handle_{s}_{idx}", (0.04, 0.18, 0.04), (s * (width * 0.5 + 0.04), dy, handle_z), mats["chrome"], bevel=0.006, parent=root)


def save_and_export(name):
    blend_path = os.path.join(BLEND_DIR, f"{name}.blend")
    glb_path = os.path.join(OUT_DIR, f"{name}.glb")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format='GLB',
        export_yup=True,
        export_apply=False,
        export_materials='EXPORT',
    )
    print(f"BLENDER_EXPORTED {name}.glb ({os.path.getsize(glb_path)/1024:.1f} KB)")


def build_hero_bike():
    clear_scene()
    m = common_materials()
    root = bpy.data.objects.new("ChinRider_HeroBike", None)
    bpy.context.collection.objects.link(root)

    # Articulated front fork group (pivots around steering axis!)
    fork = bpy.data.objects.new("fork_front", None)
    bpy.context.collection.objects.link(fork)
    fork.location = (0, 0.78, 0.36)
    parent_to(fork, root)

    make_wheel("wheel_front", 0.36, 0.11, (0, 0.0, 0.0), m, spokes=10, dark=True)
    parent_to(bpy.data.objects["wheel_front"], fork)

    for s in (-1, 1):
        make_cyl(f"fork_lower_{s}", 0.025, 0.44, (s * 0.115, -0.09, 0.2), m["silver"], rot=(0.35, 0, 0), parent=fork)
        make_cyl(f"fork_upper_{s}", 0.033, 0.44, (s * 0.115, -0.2, 0.48), m["gold"], rot=(0.35, 0, 0), parent=fork)
    make_profile_extrude("front_fender", [(-0.2, 0.0), (-0.12, 0.08), (0.14, 0.08), (0.22, -0.02)], 0.14, 0.36, m["trim"], bevel=0.015, parent=fork)
    make_cyl("handlebar", 0.018, 0.74, (0, -0.29, 0.7), m["trim"], rot=(0, math.pi / 2, 0), parent=fork)
    make_box("dash_cluster", (0.18, 0.1, 0.04), (0, -0.22, 0.74), m["trim"], rot=(-0.45, 0, 0), bevel=0.008, parent=fork)
    for s in (-1, 1):
        make_cyl(f"mirror_stalk_{s}", 0.008, 0.2, (s * 0.28, -0.28, 0.81), m["trim"], rot=(0, s * 0.42, 0), parent=fork)
        make_box(f"mirror_head_{s}", (0.13, 0.03, 0.075), (s * 0.34, -0.28, 0.89), m["mirror"], bevel=0.008, parent=fork)
    make_profile_extrude("headlight_cowl", [(-0.14, 0.0), (-0.08, 0.2), (0.16, 0.18), (0.12, -0.08)], 0.22, 0.56, m["bike_red"], bevel=0.025, parent=fork)
    make_box("headlight_lens", (0.19, 0.05, 0.11), (0, 0.08, 0.58), m["headlight"], bevel=0.012, parent=fork)

    # Rear wheel
    rw = make_wheel("wheel_rear", 0.36, 0.13, (0, -0.78, 0.36), m, spokes=10, dark=True)
    parent_to(rw, root)
    for s in (-1, 1):
        make_box(f"swingarm_{s}", (0.045, 0.66, 0.068), (s * 0.125, -0.48, 0.42), m["trim"], rot=(0.15, 0, 0), bevel=0.01, parent=root)
    make_cyl("monoshock", 0.038, 0.34, (0, -0.36, 0.62), m["caliper"], rot=(-0.48, 0, 0), parent=root)

    # Engine block, cooling fins, belly pan, exhaust + heat shield
    make_box("engine_block", (0.32, 0.48, 0.36), (0, 0.02, 0.52), m["trim"], bevel=0.025, parent=root)
    for i in range(4):
        make_box(f"cooling_fin_{i}", (0.37, 0.33, 0.016), (0, 0.04, 0.48 + i * 0.055), m["silver"], bevel=0.003, parent=root)
    make_box("belly_pan", (0.28, 0.5, 0.11), (0, 0.1, 0.33), m["bike_red"], bevel=0.02, parent=root)
    make_cyl("exhaust_header", 0.028, 0.65, (0.14, -0.14, 0.36), m["silver"], rot=(math.pi / 2 + 0.18, 0, 0), parent=root)
    make_cyl("exhaust_muffler", 0.058, 0.66, (0.21, -0.56, 0.5), m["chrome"], rot=(1.38, 0, 0), parent=root)
    make_box("exhaust_shield", (0.025, 0.42, 0.08), (0.265, -0.56, 0.52), m["trim"], rot=(-0.2, 0, 0), bevel=0.006, parent=root)

    # Trellis frame tubes
    for s in (-1, 1):
        make_cyl(f"trellis_{s}", 0.02, 0.58, (s * 0.17, -0.08, 0.7), m["bike_red"], rot=(-1.02, 0, 0), parent=root)

    # Sculpted curved fuel tank + metallic silver shrouds
    make_profile_extrude(
        "fuel_tank",
        [(-0.32, 0.0), (-0.28, 0.18), (-0.1, 0.25), (0.18, 0.22), (0.35, 0.06), (0.3, -0.06), (-0.28, -0.06)],
        0.32, 0.88, m["bike_red"], bevel=0.055, segments=3, parent=root,
    )
    for s in (-1, 1):
        make_box(f"tank_shroud_{s}", (0.04, 0.34, 0.2), (s * 0.21, 0.28, 0.84), m["silver"], rot=(0, 0, s * 0.16), bevel=0.012, parent=root)

    # Split seat & swept tail fairing
    make_box("seat_rider", (0.28, 0.44, 0.09), (0, -0.24, 0.78), m["seat"], bevel=0.025, parent=root)
    make_box("seat_pillion", (0.24, 0.34, 0.09), (0, -0.58, 0.88), m["seat"], rot=(0.16, 0, 0), bevel=0.025, parent=root)
    make_profile_extrude("tail_fairing", [(-0.22, 0.0), (0.24, 0.12), (0.3, 0.02), (-0.18, -0.08)], 0.25, 0.84, m["bike_red"], bevel=0.025, parent=root)
    make_box("taillight", (0.18, 0.04, 0.065), (0, -0.94, 0.85), m["taillight"], bevel=0.01, parent=root)
    for s in (-1, 1):
        make_box(f"ind_rear_{s}", (0.06, 0.035, 0.035), (s * 0.18, -0.92, 0.8), m["indicator"], bevel=0.005, parent=root)

    # Rear-mounted red ChinRider delivery box + gold trim
    make_box("cargo_rack", (0.36, 0.44, 0.04), (0, -0.86, 0.94), m["trim"], bevel=0.008, parent=root)
    make_box("delivery_box", (0.46, 0.42, 0.44), (0, -0.88, 1.18), m["bike_red"], bevel=0.03, parent=root)
    make_box("delivery_box_lid", (0.49, 0.45, 0.06), (0, -0.88, 1.41), m["trim"], bevel=0.015, parent=root)
    make_box("delivery_box_gold", (0.475, 0.435, 0.035), (0, -0.88, 1.07), m["gold"], bevel=0.004, parent=root)

    # Helmeted ChinRider rider
    torso = bpy.data.objects.new("rider_torso", None)
    bpy.context.collection.objects.link(torso)
    torso.location = (0, -0.22, 1.04)
    torso.rotation_euler = (0.34, 0, 0)
    parent_to(torso, root)
    make_box("rider_chest", (0.4, 0.23, 0.5), (0, 0, 0.3), m["jacket_red"], bevel=0.04, parent=torso)
    make_box("rider_gold_stripe", (0.36, 0.245, 0.04), (0, 0, 0.5), m["gold"], bevel=0.005, parent=torso)
    for s in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.095, location=(s * 0.24, 0, 0.5))
        sh = bpy.context.active_object
        sh.data.materials.append(m["jacket_black"])
        set_smooth(sh)
        parent_to(sh, torso)
        make_cyl(f"rider_arm_{s}", 0.056, 0.42, (s * 0.27, 0.17, 0.4), m["jacket_black"], rot=(-1.02, 0, s * 0.14), parent=torso)
        make_cyl(f"rider_forearm_{s}", 0.046, 0.32, (s * 0.31, 0.4, 0.28), m["jacket_red"], rot=(-1.25, 0, 0), parent=torso)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=22, ring_count=16, radius=0.165, location=(0, 0.04, 0.72))
    helm = bpy.context.active_object
    helm.scale = (0.95, 1.12, 1.0)
    helm.data.materials.append(m["helmet"])
    set_smooth(helm)
    parent_to(helm, torso)
    make_box("helmet_visor", (0.24, 0.1, 0.1), (0, 0.16, 0.72), m["visor"], bevel=0.025, parent=torso)
    for s in (-1, 1):
        make_cyl(f"rider_thigh_{s}", 0.078, 0.42, (s * 0.21, -0.02, 0.9), m["jacket_black"], rot=(-1.08, 0, s * 0.14), parent=root)
        make_cyl(f"rider_shin_{s}", 0.062, 0.42, (s * 0.25, 0.14, 0.64), m["jacket_black"], rot=(0.25, 0, 0), parent=root)
        make_box(f"rider_boot_{s}", (0.11, 0.22, 0.1), (s * 0.25, 0.18, 0.42), m["seat"], bevel=0.02, parent=root)

    save_and_export("chinrider_bike")


def build_car(name, profile_yz, width, z_off, color_spec, wheel_r, wheel_w, wheel_ys, glass_size, glass_loc, extra_fn=None):
    clear_scene()
    m = common_materials()
    color_mat = make_mat(*color_spec)
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)

    make_profile_extrude(f"{name}_body", profile_yz, width, z_off, color_mat, bevel=0.09, segments=3, parent=root)
    make_box(f"{name}_glass", glass_size, glass_loc, m["glass"], bevel=0.03, parent=root)

    front_y = max(y for y, _ in profile_yz)
    rear_y = min(y for y, _ in profile_yz)
    add_car_exterior_details(root, width + 0.12, front_y, rear_y, 0.68, 0.78, 0.96, wheel_ys[0] - 0.58, 0.84, [0.15, -0.78], m)

    for lbl, sx, sy in [("fl", -width * 0.52, wheel_ys[0]), ("fr", width * 0.52, wheel_ys[0]), ("rl", -width * 0.52, wheel_ys[1]), ("rr", width * 0.52, wheel_ys[1])]:
        w = make_wheel(f"wheel_{lbl}", wheel_r, wheel_w, (sx, sy, wheel_r), m, spokes=6, dark=(wheel_r > 0.35))
        parent_to(w, root)

    if extra_fn:
        extra_fn(root, m)
    save_and_export(name)


def build_all():
    build_hero_bike()

    # Hatchback
    build_car(
        "hatchback",
        [(-1.82, 0.0), (-1.7, 0.52), (-1.45, 0.92), (-0.95, 1.08), (0.45, 1.08), (1.05, 0.56), (1.74, 0.45), (1.84, 0.0)],
        1.62, 0.32, ("HatchWhite", (0.86, 0.88, 0.9), 0.28, 0.35, 0.85),
        0.31, 0.21, (1.16, -1.16), (1.58, 1.98, 0.42), (0, -0.24, 1.12),
    )

    # Sedan
    build_car(
        "sedan",
        [(-2.22, 0.0), (-2.12, 0.54), (-1.32, 0.62), (-0.68, 1.06), (0.52, 1.06), (1.18, 0.56), (2.12, 0.44), (2.22, 0.0)],
        1.72, 0.3, ("SedanGrey", (0.28, 0.32, 0.38), 0.26, 0.68, 0.88),
        0.34, 0.22, (1.4, -1.38), (1.66, 1.88, 0.38), (0, -0.08, 1.1),
        lambda r, m: make_box("spoiler", (1.6, 0.14, 0.045), (0, -2.08, 0.96), m["trim"], bevel=0.01, parent=r),
    )

    # Compact SUV
    build_car(
        "compact_suv",
        [(-2.04, 0.0), (-1.94, 0.68), (-1.62, 1.18), (0.46, 1.2), (1.05, 0.72), (1.96, 0.6), (2.04, 0.0)],
        1.72, 0.34, ("CompactSUVBlue", (0.1, 0.18, 0.3), 0.28, 0.62, 0.88),
        0.36, 0.24, (1.28, -1.28), (1.68, 2.26, 0.42), (0, -0.26, 1.22),
        lambda r, m: [make_box(f"rail_{s}", (0.06, 2.08, 0.06), (s * 0.64, -0.28, 1.56), m["chrome"], bevel=0.01, parent=r) for s in (-1, 1)],
    )

    # Full-Size SUV
    build_car(
        "suv",
        [(-2.42, 0.0), (-2.34, 0.72), (-1.98, 1.35), (0.56, 1.35), (1.22, 0.74), (2.32, 0.62), (2.42, 0.0)],
        1.88, 0.38, ("FullSUVBlack", (0.05, 0.06, 0.08), 0.22, 0.72, 0.95),
        0.4, 0.26, (1.52, -1.52), (1.84, 2.68, 0.5), (0, -0.26, 1.36),
        lambda r, m: [make_box(f"rail_{s}", (0.065, 2.48, 0.065), (s * 0.72, -0.28, 1.78), m["chrome"], bevel=0.01, parent=r) for s in (-1, 1)],
    )

    # Auto-Rickshaw
    clear_scene()
    m = common_materials()
    root = bpy.data.objects.new("Indian_AutoRickshaw", None)
    bpy.context.collection.objects.link(root)
    make_profile_extrude("auto_base", [(-1.28, 0.0), (-1.22, 0.72), (0.25, 0.72), (0.45, 0.6), (1.18, 0.55), (1.32, 0.0)], 1.24, 0.22, m["auto_green"], bevel=0.08, parent=root)
    make_profile_extrude("auto_canopy", [(-1.15, 0.0), (-1.18, 0.16), (-0.98, 0.72), (0.72, 0.68), (0.98, 0.0)], 1.22, 0.94, m["auto_yellow"], bevel=0.09, parent=root)
    make_box("auto_ws", (1.08, 0.06, 0.52), (0, 0.82, 1.26), m["glass"], rot=(-0.24, 0, 0), bevel=0.01, parent=root)
    make_box("auto_bumper", (1.36, 0.1, 0.1), (0, 1.32, 0.34), m["chrome"], bevel=0.02, parent=root)
    make_cyl("auto_hl", 0.11, 0.08, (0, 1.32, 0.7), m["headlight"], rot=(math.pi / 2, 0, 0), parent=root)
    for lbl, x, y in [("front", 0, 1.08), ("rl", -0.62, -0.88), ("rr", 0.62, -0.88)]:
        w = make_wheel(f"wheel_{lbl}", 0.24, 0.13, (x, y, 0.24), m, spokes=5, dark=True)
        parent_to(w, root)
    save_and_export("auto_rickshaw")

    # City Bus
    clear_scene()
    m = common_materials()
    root = bpy.data.objects.new("Indian_CityBus", None)
    bpy.context.collection.objects.link(root)
    make_profile_extrude("bus_body", [(-4.58, 0.0), (-4.55, 2.1), (-4.35, 2.42), (4.32, 2.42), (4.55, 1.9), (4.6, 0.0)], 2.38, 0.42, make_mat("BusTeal", (0.08, 0.32, 0.38), 0.34, 0.4, 0.7), bevel=0.08, segments=2, parent=root)
    make_box("bus_side_glass", (2.44, 8.2, 0.94), (0, 0, 1.92), m["glass"], bevel=0.02, parent=root)
    make_box("bus_ws", (2.22, 0.08, 1.28), (0, 4.64, 1.88), m["glass"], bevel=0.015, parent=root)
    make_box("bus_led_board", (1.52, 0.08, 0.24), (0, 4.56, 2.66), m["led_board"], bevel=0.01, parent=root)
    for y in (-1.45, 1.45):
        make_box(f"bus_ac_{y}", (1.42, 1.72, 0.34), (0, y, 2.98), m["plate"], bevel=0.04, parent=root)
    for lbl, x, y in [("fl", -1.2, 2.8), ("fr", 1.2, 2.8), ("rl", -1.2, -2.6), ("rr", 1.2, -2.6)]:
        w = make_wheel(f"wheel_{lbl}", 0.5, 0.3, (x, y, 0.5), m, spokes=6, dark=True)
        parent_to(w, root)
    save_and_export("city_bus")

    # Delivery Van & Ambulance
    for vname, col, is_amb in [("delivery_van", (0.85, 0.87, 0.9), False), ("ambulance", (0.94, 0.95, 0.96), True)]:
        clear_scene()
        m = common_materials()
        root = bpy.data.objects.new(vname, None)
        bpy.context.collection.objects.link(root)
        make_profile_extrude(f"{vname}_body", [(-2.36, 0.0), (-2.28, 1.72), (1.35, 1.72), (1.72, 1.56), (2.25, 0.85), (2.35, 0.0)], 1.88, 0.34, make_mat(f"{vname}_paint", col, 0.34, 0.28, 0.72), bevel=0.08, parent=root)
        make_box(f"{vname}_ws", (1.78, 0.08, 0.66), (0, 1.96, 1.48), m["glass"], rot=(-0.34, 0, 0), bevel=0.015, parent=root)
        stripe_mat = make_mat(f"{vname}_stripe", (0.82, 0.06, 0.1) if is_amb else (0.14, 0.28, 0.44), 0.42)
        make_box(f"{vname}_stripe", (1.94, 4.3, 0.16), (0, -0.12, 0.98), stripe_mat, bevel=0.01, parent=root)
        if is_amb:
            make_box("lightbar_base", (1.22, 0.28, 0.1), (0, 0.78, 2.08), m["trim"], bevel=0.015, parent=root)
            make_box("beacon_red", (0.46, 0.24, 0.14), (-0.34, 0.78, 2.16), m["red_beacon"], bevel=0.02, parent=root)
            make_box("beacon_blue", (0.46, 0.24, 0.14), (0.34, 0.78, 2.16), m["blue_beacon"], bevel=0.02, parent=root)
        for lbl, x, y in [("fl", -0.96, 1.42), ("fr", 0.96, 1.42), ("rl", -0.96, -1.48), ("rr", 0.96, -1.48)]:
            w = make_wheel(f"wheel_{lbl}", 0.37, 0.24, (x, y, 0.37), m, spokes=5, dark=True)
            parent_to(w, root)
        save_and_export(vname)

    # Commercial Truck
    clear_scene()
    m = common_materials()
    root = bpy.data.objects.new("commercial_truck", None)
    bpy.context.collection.objects.link(root)
    make_profile_extrude("truck_cab", [(-0.92, 0.0), (-0.85, 1.72), (0.55, 1.72), (0.9, 1.05), (0.95, 0.0)], 1.92, 0.38, make_mat("TruckCabBlue", (0.2, 0.28, 0.38), 0.38, 0.45, 0.6), bevel=0.08, parent=root)
    # Move cab forward
    bpy.data.objects["truck_cab"].location.y = 1.9
    make_box("truck_ws", (1.82, 0.08, 0.68), (0, 2.68, 1.62), m["glass"], rot=(-0.16, 0, 0), bevel=0.015, parent=root)
    make_box("truck_cargo", (2.08, 3.85, 2.15), (0, -1.0, 1.62), make_mat("CargoMetal", (0.76, 0.78, 0.8), 0.56, 0.28), bevel=0.03, parent=root)
    for lbl, x, y in [("fl", -0.98, 1.85), ("fr", 0.98, 1.85), ("rl", -0.98, -1.65), ("rr", 0.98, -1.65)]:
        w = make_wheel(f"wheel_{lbl}", 0.42, 0.26, (x, y, 0.42), m, spokes=6, dark=True)
        parent_to(w, root)
    save_and_export("commercial_truck")

    # Scooter & Delivery Bike
    for bname, is_del in [("scooter", False), ("delivery_bike", True)]:
        clear_scene()
        m = common_materials()
        root = bpy.data.objects.new(bname, None)
        bpy.context.collection.objects.link(root)
        pcol = (0.72, 0.06, 0.1) if is_del else (0.14, 0.32, 0.52)
        make_profile_extrude(f"{bname}_body", [(-0.76, 0.0), (-0.68, 0.46), (0.22, 0.62), (0.55, 0.52), (0.74, 0.0)], 0.34, 0.28, make_mat(f"{bname}_paint", pcol, 0.28, 0.45, 0.8), bevel=0.05, parent=root)
        make_cyl(f"{bname}_bar", 0.02, 0.62, (0, 0.45, 0.98), m["trim"], rot=(0, math.pi / 2, 0), parent=root)
        make_box(f"{bname}_rider", (0.38, 0.24, 0.5), (0, -0.06, 1.12), m["jacket_red"] if is_del else m["jacket_black"], rot=(0.18, 0, 0), bevel=0.03, parent=root)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.15, location=(0, 0, 1.5))
        hl = bpy.context.active_object
        hl.data.materials.append(m["helmet"])
        set_smooth(hl)
        parent_to(hl, root)
        if is_del:
            make_box(f"{bname}_box", (0.42, 0.32, 0.44), (0, -0.36, 1.18), m["bike_red"], bevel=0.025, parent=root)
        for lbl, y in [("front", 0.66), ("rear", -0.64)]:
            w = make_wheel(f"wheel_{lbl}", 0.26, 0.11, (0, y, 0.26), m, spokes=5, dark=True)
            parent_to(w, root)
        save_and_export(bname)


if __name__ == "__main__":
    build_all()
