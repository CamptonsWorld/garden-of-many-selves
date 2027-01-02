// The sky over Lull: violet galaxy in large dots, a low sun with its bands, and the arms of the galaxy. Made by a tool, not by hand.
export const SKY = `#define sat(x) clamp(x, 0.0, 1.0)
vec3 bands(vec3 c, vec3 d, vec3 up, vec3 to, float height, int odd, float burnt);
    float hash(int a, int b, int c)
    {
        uint h = 2166136261u;
        h = (h ^ uint(a)) * 16777619u; h = h ^ (h >> 15);
        h = (h ^ uint(b)) * 16777619u; h = h ^ (h >> 15);
        h = (h ^ uint(c)) * 16777619u; h = h ^ (h >> 15);
        h = h * 2654435761u; h = h ^ (h >> 13);
        return float((h >> 8)) / 16777216.0;
    }
    float wave(int ribbon, float x, int seed)
    {
        float i = floor(x); float f = x - i; f = f * f * (3.0 - 2.0 * f);
        return mix(hash(ribbon, int(i), seed), hash(ribbon, int(i) + 1, seed), f);
    }
    vec3 disc(float x, float y)
    {
        float r = 0.0; float u = 0.0; float v = 0.0; float q = 0.5;
        for (int k = 0; k < 7; k++)
        {
            q = 0.5105 + 0.148 * (r / 100.0 - 0.5);
            float X = x - 244.5 + 0.0922 * r; float Y = y - 118.5 - 0.1483 * r;
            u = X * 0.92326 - Y * 0.38419; v = (X * 0.38419 + Y * 0.92326) / q;
            r = min(sqrt(u * u + v * v), 170.0);
        }
        return vec3(r, atan(v, u), q);
    }
    vec2 place(float r, float f)
    {
        float q = 0.5105 + 0.148 * (r / 100.0 - 0.5); float u = r * cos(f); float v = r * sin(f) * q;
        return vec2(244.5 - 0.0922 * r + u * 0.92326 + v * 0.38419, 118.5 + 0.1483 * r - u * 0.38419 + v * 0.92326);
    }
    vec3 tone(int row, float b)
    {
        const vec3 C[48] = vec3[48](
            vec3(10, 3, 26), vec3(26, 8, 52), vec3(46, 16, 82), vec3(72, 24, 106), vec3(104, 36, 130), vec3(146, 58, 160), vec3(188, 90, 190), vec3(224, 134, 224), vec3(248, 180, 248), vec3(255, 216, 255), vec3(255, 244, 255), vec3(255, 255, 255),
            vec3(5, 4, 19), vec3(9, 7, 31), vec3(17, 11, 46), vec3(27, 18, 64), vec3(42, 26, 88), vec3(60, 38, 112), vec3(84, 56, 142), vec3(116, 84, 174), vec3(158, 128, 208), vec3(204, 184, 238), vec3(236, 226, 252), vec3(255, 255, 255),
            vec3(8, 3, 22), vec3(22, 6, 44), vec3(40, 10, 70), vec3(66, 14, 96), vec3(100, 20, 126), vec3(140, 32, 158), vec3(180, 48, 186), vec3(214, 76, 214), vec3(236, 126, 236), vec3(250, 186, 250), vec3(255, 230, 255), vec3(255, 255, 255),
            vec3(22, 8, 6), vec3(44, 14, 5), vec3(74, 24, 6), vec3(112, 38, 8), vec3(156, 56, 12), vec3(202, 82, 20), vec3(236, 114, 36), vec3(252, 150, 66), vec3(255, 186, 108), vec3(255, 216, 154), vec3(255, 240, 204), vec3(255, 255, 244));
        return C[row * 12 + clamp(int(floor(b * 12.0)), 0, 11)];
    }
    float strokes(float r, float f, float t, float squeeze, int count, float longest, float fat, float amount, int seed)
    {
        float pitch = 8.8; float width = 6.28318531 * pitch / float(count);
        float g = (r / pitch - f) * float(count) / 6.28318531; float light = 0.0;
        for (int k = 0; k <= 1; k++)
        {
            float n = floor(g - 0.5) + float(k); float s = f + (n + 0.5) * 6.28318531 / float(count);
            if (s <= 0.0) continue;
            int id = (int(n) % count + count) % count; float way = 0.5 * pitch * s * s + 7.0 * t;
            float a = wave(id, way / longest, seed); float b = wave(id, way / (longest * 0.27), seed + 1); float c = wave(id, way / (longest * 0.9), seed + 2);
            float halfWide = sat((a * 1.25 + b * 0.45 - 1.0 + amount) * 1.6) * fat * 0.5 / squeeze; float off = abs(((g - n - 0.5) - (c - 0.5) * 0.7) * width / squeeze);
            float cover = sat(halfWide + 0.5 - off) * sat(halfWide * 3.0);
            light = max(light, cover * (0.45 + 0.55 * sat(a * 0.9 + b * 0.5 - 0.2)));
        }
        return light;
    }
    float riders(int px, int py, float r, float f, float spun, float t, int count, float cell, float chance, int arm, int seed)
    {
        float pitch = 8.8; float g = (r / pitch - f) * float(count) / 6.28318531; float got = 0.0;
        for (int k = -1; k <= 1; k++)
        {
            float n = floor(g) + float(k); float s = f + (n + 0.5) * 6.28318531 / float(count);
            if (s <= 0.3) continue;
            int id = (int(n) % count + count) % count; float c0 = floor((0.5 * pitch * s * s + 7.0 * t) / cell);
            for (int j = -1; j <= 1; j++)
            {
                int c = int(c0) + j;
                if (hash(id, c, seed) > chance) continue;
                float w = (float(c) + hash(id, c, seed + 1)) * cell - 7.0 * t;
                if (w <= 0.0) continue;
                float s2 = sqrt(2.0 * w / pitch); float side = (hash(id, c, seed + 2) - 0.5) * 0.9;
                vec2 p = place(pitch * (s2 + side * 6.28318531 / float(count)), s2 - (n + 0.5) * 6.28318531 / float(count) - spun);
                int dx = int(floor(p.x)) - px; int dy = int(floor(p.y)) - py; if (dx < 0) dx = -dx; if (dy < 0) dy = -dy;
                if (dx + dy > 4) continue;
                float big = hash(id, c, seed + 3); float glint = 0.5 + 0.5 * sin(t * (1.5 + 3.0 * hash(id, c, seed + 4)) + 40.0 * big);
                int reach = arm == 0 ? 0 : int(floor((1.0 + 2.2 * big) * (0.45 + 0.55 * glint) + 0.5));
                if ((dx == 0 && dy <= reach) || (dy == 0 && dx <= reach)) got = max(got, (0.55 + 0.45 * glint) * (1.0 - 0.27 * float((dx + dy))));
            }
        }
        return got;
    }
    float beam(float x, float y, float ax, float ay, float bx, float by, float w, float t, int seed)
    {
        float dx = bx - ax; float dy = by - ay; float n = sqrt(dx * dx + dy * dy); dx = dx / n; dy = dy / n;
        float s = (x - ax) * dx + (y - ay) * dy; float o = abs((x - ax) * dy - (y - ay) * dx) / 1.0;
        if (s < -4.0 || s > n || o > w * 4.0) return 0.0;
        float k = sat(s / n); float knot = wave(seed, s / 13.0 - t * 2.6, 5) * 0.7 + wave(seed, s / 5.0 - t * 5.5, 6) * 0.3;
        float wide = (w * pow(1.0 - k, 0.8) + 0.55) * (0.8 + 0.45 * knot); float core = exp(-o * o / (wide * wide * 0.55));
        return core * pow(1.0 - k, 0.62) * (0.62 + 0.62 * knot) + 0.40 * exp(-o * o / (wide * wide * 4.5)) * (1.0 - k) * (1.0 - k);
    }
    float still(int x, int y) { return max(beam(float(x) + 0.5, float(y) + 0.5, 242.0, 114.0, 203.0, 22.0, 4.6, 0.0, 1), beam(float(x) + 0.5, float(y) + 0.5, 253.0, 140.0, 276.0, 203.0, 2.6, 0.0, 2)); }
    ivec3 mark(sampler2D Arms, int x, int y) { vec4 c = texelFetch(Arms, ivec2(x, y), 0); return ivec3(int(floor(c.x * 255.0 + 0.5)), int(floor(c.y * 255.0 + 0.5)), int(floor(c.z * 255.0 + 0.5))); }
    float turned(float t) { return 0.1309 * t * t / (t + 0.8); }
    vec3 arms(sampler2D Arms, int px, int py, vec3 behind, float t)
    {
        int i = px - 96; int j = py + 8; if (i < 0 || j < 0 || i >= 296 || j >= 270) return behind;
        ivec3 m = mark(Arms, i, 571 + j); int ring = m.x * 4 + m.y / 64; int kind = m.z % 4; float way = float(((m.y % 64) * 64 + m.z / 4)) / 4096.0 + turned(t) / 6.28318531;
        if (kind >= 2) { ivec3 s = mark(Arms, 296 + i, 571 + j); behind = vec3(float(s.x), float(s.y), float(s.z)); }
        if (ring > 570) return behind;
        float far = max(float(mark(Arms, 600 + ring / 256, 571 + ring % 256).x), 12.0); float run = way + 7.0 * t / far / 6.28318531;
        ivec3 a = mark(Arms, int(floor((way - floor(way)) * 1023.999)), ring); if (a.y >= 224) return behind;
        ivec3 b = mark(Arms, int(floor((run - floor(run)) * 1023.999)), ring);
        int lit = a.x + b.z - 128; ivec3 c = mark(Arms, 608 + clamp(lit / 16, 0, 15), 571 + a.y / 32); vec3 light = vec3(float(c.x), float(c.y), float(c.z));
        if (far > 13.0 && lit >= 240 && lit < 254) light = lit < 247 ? vec3(253.0, 208.0, 252.0) : vec3(255.0, 230.0, 255.0);          
        if (kind % 2 == 1 || dot(light, vec3(0.30, 0.59, 0.11)) > dot(behind, vec3(0.30, 0.59, 0.11))) return light;
        return behind;
    }
    vec3 load(sampler2D Parts, int column, int f, int i, int j) { vec4 c = texelFetch(Parts, ivec2(i + 480 * column, j + 480 * f), 0); return vec3(floor(c.x * 255.0 + 0.5), floor(c.y * 255.0 + 0.5), floor(c.z * 255.0 + 0.5)); }
    float light(vec3 c) { return dot(c, vec3(0.30, 0.59, 0.11)); }
    vec3 jet(sampler2D Parts, int px, int py, vec3 c, float t)
    {
        float y = float(py) + 0.5; float s = 114.0 - y; float o = float(px) + 0.5 - (237.3 - s * 0.375);
        if (s > -6.0 && s < 11.0 && abs(o - (11.0 - s) * 0.35) < 3.3)
        {
            vec3 foot = load(Parts, 4, 0, px, py + 105); if (light(foot) > light(c)) c = foot;
        }
        bool up = s > 5.0 && s < 96.0 && abs(o) < min(2.4 + 0.16 * (s - 5.0), 9.0);
        bool down = false;
        if (!up) { s = y - 154.0; o = float(px) + 0.5 - (257.8 + s * 0.354); down = s > 0.0 && s < 50.0 && abs(o) < 3.2; }
        if (!up && !down) return c;
        float knot = wave(up ? 1 : 2, s / 13.0 - t * 2.6, 5) * 0.7 + wave(up ? 1 : 2, s / 5.0 - t * 5.5, 6) * 0.3; float reach = sat((s - (up ? 5.0 : 1.0)) / 20.0) * (up ? 9.0 : 6.0);
        int n = int(floor(reach * (1.0 - 2.0 * knot) + 0.5)); float s2 = max(s + float(n), up ? 5.0 : 1.0);
        float x2 = up ? 237.3 - s2 * 0.375 + o : 257.8 + s2 * 0.354 + o; float y2 = up ? 114.0 - s2 : 154.0 + s2;
        vec3 b = load(Parts, 4, 0, clamp(int(floor(x2)), 0, 479), clamp(int(floor(y2)) + 105, 0, 479)); return light(b) > light(c) ? b : c;
    }
    vec3 galaxy(sampler2D Parts, sampler2D Arms, int px, int py, vec3 behind, float t)
    {
        float x = float(px) + 0.5; float y = float(py) + 0.5; vec3 d = disc(x, y); float r = d.x; vec3 c = arms(Arms, px, py, behind, t);
        if (r < 126.0 && r > 18.0)
        {
            float spun = turned(t); float g = d.y + spun; float fade = sat((126.0 - r) / 30.0);
            float s1 = riders(px, py, r, g, spun, t, 14, 11.0, 0.105, 0, 51); float s2 = riders(px, py, r, g, spun, t, 5, 30.0, 0.17, 1, 71); float star = max(s1, s2) * fade;
            if (star > 0.12)
            {
                vec3 w = hash(int(floor(r / 7.0)), 3, 5) > 0.5 ? vec3(176, 186, 244) : vec3(236, 176, 232); vec3 shown = star > 0.86 ? vec3(255, 250, 255) : star > 0.45 ? w : mix(c, w, 0.5);
                if (light(shown) > light(c)) c = shown;
            }
        }
        return jet(Parts, px, py, c, t);
    }
    vec3 hole(sampler2D Parts, int px, int py, vec3 behind, float t)
    {
        const vec3 FIRE[13] = vec3[13]( vec3(57, 21, 7), vec3(71, 30, 13), vec3(94, 36, 14), vec3(127, 48, 18), vec3(160, 62, 26), vec3(185, 80, 38), vec3(203, 104, 48), vec3(225, 128, 72), vec3(240, 167, 96), vec3(243, 192, 126), vec3(249, 208, 145), vec3(254, 226, 178), vec3(255, 244, 216) );
        float x = float(px) + 0.5 - 43.5; float y = float(py) + 0.5 - 38.5; float r = sqrt(x * x + y * y); if (r > 34.0) return behind;
        vec3 own = load(Parts, 4, 0, px, py + 105); if (load(Parts, 3, 0, px, py + 105).y > 0.5) return behind;
        float l = light(own); if (r > 12.0 && l < light(behind) + 12.0) return behind;
        if (l < 60.0) return own;
        float along = x * 0.8829 - y * 0.4695; float across = x * 0.4695 + y * 0.8829; float a = atan(y, x); float run = 0.0;
        if (r > 12.5 || abs(across - 1.2) < 2.2) run = wave(3, along / 5.5 - t * 2.6 + 40.0, 9) * 0.65 + wave(3, along / 2.3 - t * 5.0 + 80.0, 10) * 0.35;
        else if (across < 1.2) run = wave(4, a * 2.2 + t * 2.3 + 40.0, 11) * 0.7 + wave(4, a * 5.0 + t * 4.6 + 40.0, 12) * 0.3;
        else run = wave(5, 40.0 - a * 2.2 + t * 2.3, 13) * 0.7 + wave(5, 40.0 - a * 5.0 + t * 4.6, 14) * 0.3;
        int step_ = int(floor((run - 0.47) * 6.4 + 0.5)); if (step_ == 0) return own;
        int at = 0; for (int k = 1; k < 13; k++) if (l > light(FIRE[k]) - 6.0) at = k;
        return FIRE[clamp(at + step_, 2, 12)];
    }
    vec3 shooting(int px, int py, vec3 behind, float t)
    {
        const vec3 HEAD[4] = vec3[4]( vec3(306.0, 193.0, 1.0), vec3(306.0, 247.0, 1.0), vec3(368.0, 255.0, 0.55), vec3(225.0, 257.0, 1.0) );
        for (int k = 0; k < 4; k++)
        {
            float speed = 21.0 + 9.0 * hash(k, 1, 401); float gone = HEAD[k].y - 152.0 + speed * t; float round_ = floor(gone / 190.0); float way = gone - 190.0 * round_; int n = int(round_);
            float lane = n == 0 ? HEAD[k].x - (HEAD[k].y - 152.0) * 0.348 : 252.0 + 190.0 * (hash(k, n, 402) - 0.42); float bright = n == 0 ? HEAD[k].z : 0.55 + 0.45 * hash(k, n, 403);
            int hy = 152 + int(floor(way)); int up = hy - py; if (up < -1 || up > 25) continue;
            int hx = int(floor(lane + float((hy - 152)) * 0.348 + 0.5)); float grow = sat(way / 26.0);
            if (up == 0 && px == hx) return grow > 0.15 ? vec3(250.0, 204.0, 254.0) : behind;
            if (up == 0 && (px == hx - 1 || px == hx + 1)) return grow > 0.35 ? vec3(192.0, 154.0, 212.0) : behind;
            if (up == -1 && px == hx) return grow > 0.35 ? vec3(162.0, 120.0, 179.0) : behind;
            if (up == 1 && px == hx) return grow > 0.15 ? vec3(181.0, 130.0, 184.0) : behind;
            if (up < 2 || float(up) > 25.0 * grow || px != int(floor(lane + float((py - 152)) * 0.348 + 0.5))) continue;
            float f = float(up); vec3 c = f < 14.0 * bright + 1.0 ? vec3(122.0, 71.0, 113.0) : f < 18.0 * bright + 2.0 ? vec3(77.0, 48.0, 89.0) : vec3(55.0, 35.0, 68.0);
            if (hash(k, py, 404 + n) > 0.93) return behind;
            return c.x + c.y > behind.x + behind.y ? c : behind;
        }
        return behind;
    }
    vec3 crumbs(int px, int py, vec3 behind, float t)
    {
        const vec2 AT[13] = vec2[13]( vec2(407.0, 174.4), vec2(429.2, 173.2), vec2(433.6, 184.3), vec2(452.2, 197.2), vec2(387.6, 198.7), vec2(383.6, 213.4), vec2(407.6, 233.8), vec2(376.6, 242.3), vec2(337.2, 238.8), vec2(332.0, 246.8), vec2(326.6, 262.6), vec2(328.8, 151.9), vec2(336.8, 141.2) );
        for (int k = 0; k < 13; k++)
        {
            vec2 at = AT[k]; float dx = float(px) + 0.5 - at.x; float dy = float(py) + 0.5 - at.y;
            if (dx < -14.0 || dx > 14.0 || dy < -14.0 || dy > 14.0) continue;
            float own = hash(k, 2, 411); float turn = t * (0.10 + 0.06 * own); dx = dx - floor(8.0 * sin(turn) + 0.5); dy = dy - floor(4.0 * (1.0 - cos(turn)) + 0.5);
            float spin = t * (0.7 + 0.8 * own); float a = 2.55 + 0.75 * sin(spin); float b = 1.75 - 0.45 * sin(spin + 0.6); float lean = 0.35 * sin(spin * 0.5); float y = dy + dx * lean;
            if (dx * dx / (a * a) + y * y / (b * b) > 1.0) continue;
            return y < -0.6 ? vec3(113.0, 109.0, 152.0) : y < 0.7 ? vec3(84.0, 78.0, 122.0) : vec3(44.0, 41.0, 72.0);
        }
        return behind;
    }
    vec3 rim(int px, int py, vec3 c, float t)
    {
        float x = float(px) + 0.5 - 346.0; float y = float(py) + 0.5 - 180.0; float r = sqrt(x * x + y * y); if (abs(r - 12.6) > 1.0 || c.z < 40.0) return c;
        float a = (atan(y, x) + 3.14159265) * 2.54648; float i = floor(a + t * 0.8); float g = a + t * 0.8 - i; g = g * g * (3.0 - 2.0 * g); int n0 = ((int(i)) % 16 + 16) % 16; int n1 = (n0 + 1) % 16;
        float run = mix(hash(n0, 3, 421), hash(n1, 3, 421), g); return c * (0.80 + 0.15 * floor(run * 4.0));
    }
    vec3 ray(int f, float i, float j)
    {
        float u = (i + 0.5) / 240.0 - 1.0; float v = (j + 0.5) / 240.0 - 1.0;
        if (f == 1) return vec3(-u, 1.0, -v);
        if (f == 2) return vec3(-1.0, -u, -v);
        if (f == 3) return vec3(u, -1.0, -v);
        if (f == 4) return vec3(v, u, 1.0);
        if (f == 5) return vec3(-v, u, -1.0);
        return vec3(1.0, u, -v);
    }
    ivec3 pixel(vec3 q)
    {
        vec3 a = abs(q); int f = 0; float u = 0.0; float v = 0.0;
        if (a.x >= a.y && a.x >= a.z) { f = q.x > 0.0 ? 0 : 2; u = q.y / q.x; v = -q.z / a.x; }
        else if (a.y >= a.z) { f = q.y > 0.0 ? 1 : 3; u = -q.x / q.y; v = -q.z / a.y; }
        else { f = q.z > 0.0 ? 4 : 5; u = q.y / a.z; v = (q.z > 0.0 ? q.x : -q.x) / a.z; }
        return ivec3(f, clamp(int(floor((u + 1.0) * 240.0)), 0, 479), clamp(int(floor((v + 1.0) * 240.0)), 0, 479));
    }
    vec3 view(sampler2D Parts, sampler2D Arms, int f, int i, int j, float t)
    {
        if (t <= 0.0) return load(Parts, 4, f, i, j);
        float rise = smoothstep(0.0, 3.0, t); vec3 info = load(Parts, 3, f, i, j); vec3 q = ray(f, float(i), float(j)); ivec3 from = ivec3(f, i, j);
        if (info.x > 0.5)
        {
            vec3 d = normalize(q); vec3 c0 = vec3(0.9974, 0.0187, 0.0686); float near = clamp(dot(d, c0), -1.0, 1.0); float far = sqrt(max(1.0 - near * near, 0.0001));
            vec3 in_ = (c0 - d * near) / far; vec3 side = cross(d, in_); float R = atan(far, near) * 240.0; float turn = atan(dot(d, vec3(-0.0187, 0.9998, 0.0)), dot(d, vec3(-0.0686, -0.0013, 0.9976)));
            float w1 = sin(0.074 * R + 0.95 * t + 1.6 * sin(3.0 * turn + 0.021 * R - 0.17 * t)); float w2 = sin(0.047 * R + 0.71 * t + 2.2 * sin(2.0 * turn - 0.034 * R + 0.13 * t) + 1.0);
            float push = info.x / 16.0 * rise * length(q) / 240.0;
            from = pixel(q + in_ * (push * w1 * 0.95) + side * (push * w2 * 0.75));
        }
        vec3 c = load(Parts, (i + j) % 2, from.x, from.y, from.z);
        if (f == 0)
        {
            int y = j - 105;
            if (y > -8 && y < 262 && i > 96 && i < 392) c = galaxy(Parts, Arms, i, y, c, t);
            if (i < 86 && y > 4 && y < 74) c = hole(Parts, i, y, c, t);
            if (i > 316 && y > 128) c = crumbs(i, y, c, t);
            if (i > 330 && i < 362 && y > 164 && y < 196) c = rim(i, y, c, t);
        }
        int code = int(info.y);
        if (code > 0)
        {
            int d = (code - 1) % 12; int phase = (code - 1) / 12; float p = 0.299 * float(phase); float glint = 0.5 + 0.5 * sin(t * (1.1 + 0.13 * float((phase % 7))) + p); glint = 1.0 - (1.0 - glint) * 0.62 * rise; vec3 s = load(Parts, 2, f, i, j);
            if (d == 0) c = glint > 0.22 ? s : mix(c, s, 0.6);
            else if (float(d) <= 2.0 + 9.5 * glint) c = s;
        }
        if (t < 2.6)
        {
            int y = j - 105; bool disc_ = f == 0 && y > -8 && y < 262 && i > 96 && i < 392; bool fire = f == 0 && i < 86 && y > 4 && y < 74;
            if (disc_ || fire)
            {
                vec3 d = disc(float(i) + 0.5, float(y) + 0.5); float g = (d.x / 8.8 - d.y) * 3.5014; float n = floor(g); float s_ = d.y + (n + 0.5) * 0.2856; int id = (int(n) % 22 + 22) % 22;
                float late = disc_ ? 0.35 + min(d.x, 126.0) / 126.0 * 1.15 + 1.0 * wave(id, (4.4 * s_ * s_ + 7.0 * t) / 13.0, 301) + 0.1 * hash(i, j, 7) : 0.4 + 1.6 * wave(5, atan(float(y) - 38.0, float(i) - 43.0) * 3.0 + 12.0, 302);
                if (t < late && info.z < 0.5)
                {
                    c = load(Parts, 4, f, i, j);
                    if (disc_ && d.x < 120.0 && d.x > 1.0)
                    {
                        vec2 p = place(d.x, d.y + turned(t)); int a = clamp(int(floor(p.x)), 0, 479); int b = clamp(int(floor(p.y)) + 105, 0, 479);
                        float jet = max(still(i, y), still(a, b - 105));
                        if (jet < 0.03 && load(Parts, 3, 0, i, j).y < 0.5 && load(Parts, 3, 0, a, b).y < 0.5) c = load(Parts, 4, 0, a, b);
                    }
                }
            }
        }
        if (f == 0 && j > 256 && i > 150 && i < 470) c = shooting(i, j - 105, c, t);
        return c;
    }
    vec3 sun(int px, int py, vec3 c, float t, float burnt)
    {
        const float Far[10] = float[10]( 13.5, 15.6, 18.2, 20.4, 22.4, 29.0, 38.0, 50.0, 64.0, 74.0 );
        const vec3 Day[10] = vec3[10]( vec3(255, 252, 232), vec3(255, 243, 196), vec3(255, 226, 146), vec3(255, 200, 100), vec3(246, 164, 70), vec3(196, 108, 48), vec3(120, 62, 40), vec3(66, 36, 36), vec3(36, 22, 32), vec3(18, 13, 26) );
        const vec3 End[10] = vec3[10]( vec3(255, 172, 96), vec3(246, 120, 60), vec3(214, 74, 40), vec3(170, 44, 32), vec3(128, 30, 28), vec3(88, 20, 26), vec3(56, 14, 24), vec3(34, 10, 22), vec3(20, 7, 18), vec3(11, 5, 14) );
        float x = float(px) + 0.5 - 43.25; float y = float(py) + 0.5 - 38.0; float r = sqrt(x * x + y * y); if (r > 76.0) return c;
        float a = atan(y, x); float swell = 0.55 * sin(0.9 * t + 3.0 * a) + 0.45 * sin(1.7 * t - 5.0 * a); float odd = (px + py) % 2 == 0 ? -0.75 : 0.75; int k = 10;
        for (int i = 9; i >= 0; i--) { float edge = Far[i] + swell * (i > 4 ? 1.0 : 0.5) + (i > 3 ? odd * min(1.0 + 0.12 * float((i - 4)), 1.6) : 0.3 * odd); if (r < edge) k = i; }
        float ax = abs(x); float ay = abs(y); float long_ = max(ax, ay); float side = min(ax, ay); float grow = 3.0 * sin(1.3 * t + (ax > ay ? 0.0 : 1.9) + (x + y > 0.0 ? 0.8 : 0.0)); int arm = 10;
        if (side < 1.0 && long_ < 46.0 + grow) arm = long_ < 30.0 + 0.5 * grow ? 3 : (long_ < 38.0 + grow ? 4 : 6);
        if (abs(ax - ay) < 0.6 && long_ < 25.0 + 0.6 * grow) arm = 4;
        k = min(k, arm); if (k > 9) return c; vec3 f = mix(Day[k], End[k], sat(burnt)); return light(f) > light(c) || k < 7 ? f : c;
    }
    vec3 bands_low(vec3 c, vec3 d, vec3 up, vec3 to, float height, int odd, float burnt)
    {
        const vec3 Warm[5] = vec3[5]( vec3(255, 222, 150), vec3(222, 150, 88), vec3(134, 80, 66), vec3(66, 42, 54), vec3(28, 22, 40) );
        const vec3 Cool[5] = vec3[5]( vec3(66, 146, 140), vec3(30, 86, 100), vec3(16, 50, 72), vec3(9, 28, 48), vec3(5, 15, 32) );
        const vec3 Fire[5] = vec3[5]( vec3(190, 60, 34), vec3(128, 34, 30), vec3(74, 20, 28), vec3(38, 12, 24), vec3(18, 7, 18) );
        float low = dot(d, up); float dip = sqrt(max(0.0, 1.0 - 25600.0 / ((160.0 + height) * (160.0 + height)))); float over = (low + dip) * 240.0; if (over < -70.0 || over > 60.0) return c;      
        float high = dot(up, to); vec3 a = d - up * low; vec3 b = to - up * high; float near_ = dot(a, b) / max(sqrt(dot(a, a) * dot(b, b)), 0.0001); float dither = odd == 0 ? -0.5 : 0.5;
        float day = smoothstep(-0.56, -0.06, high + 0.16 * near_); float warm = smoothstep(0.55, 0.93, near_) * (1.0 - smoothstep(0.55, 0.88, high)); warm = clamp(floor(warm * 5.0 + 0.5 + 0.5 * dither), 0.0, 5.0) / 5.0;
        int k = max(int(floor((max(over, 0.0) + dither) / 8.2 + (1.0 - day) * 4.6)), 0); if (k > 4) return c; vec3 f = mix(mix(Cool[k], Warm[k], warm), Fire[k], sat(burnt) * (0.4 + 0.6 * warm)); return light(f) > light(c) ? f : c;
    }
    vec3 view(sampler2D Parts, sampler2D Arms, vec3 d, vec3 up, float height, float t, float burnt)
    {
         ivec3 p = pixel(d); vec3 q = normalize(ray(p.x, float(p.y), float(p.z))); vec3 c = view(Parts, Arms, p.x, p.y, p.z, max(t, 0.05) + 3.0);
        if (p.x == 0 && p.y < 124 && p.z < 224)
        {
            float x = float(p.y) + 0.5 - 43.5; float y = float((p.z - 105)) + 0.5 - 38.5; if (x * x + y * y < 35.0 * 35.0) c = load(Parts, (p.y + p.z) % 2, 0, p.y, p.z);
            c = sun(p.y, p.z - 105, c, t, burnt);
        }
        else if (p.x == 3 && p.y > 400) { vec3 s = q * (1.0 / max(q.x, 0.05)); if (q.x > 0.2) c = sun(int(floor((s.y + 1.0) * 240.0)), int(floor((1.0 - s.z) * 240.0)) - 105, c, t, burnt); }
        return bands(c, q, up, vec3(0.73881, -0.6049, 0.29706), height, (p.y + p.z) % 2, burnt);
    }
    vec3 also(vec3 c, vec3 d, vec4 other)
    {
        if (other.w <= 1.0) return c;  ivec3 p = pixel(d); vec3 q = normalize(ray(p.x, float(p.y), float(p.z)));
        return bands(c, q, vec3(other.x, other.y, other.z), vec3(0.73881, -0.6049, 0.29706), (other.w - 1.0) * 160.0, (p.y + p.z) % 2, 0.0);
    }
    vec3 bands(vec3 c, vec3 d, vec3 up, vec3 to, float height, int odd, float burnt)
    {
        const vec3 Warm[8] = vec3[8]( vec3(255, 236, 180), vec3(255, 214, 140), vec3(244, 176, 100), vec3(208, 130, 84), vec3(150, 90, 78), vec3(98, 62, 70), vec3(60, 42, 62), vec3(32, 26, 48) );
        const vec3 Cool[8] = vec3[8]( vec3(150, 226, 204), vec3(96, 196, 186), vec3(58, 156, 162), vec3(36, 116, 136), vec3(22, 82, 110), vec3(14, 56, 84), vec3(9, 36, 60), vec3(5, 20, 38) );
        const float Thick[8] = float[8]( 0.97, 0.93, 0.86, 0.74, 0.60, 0.44, 0.28, 0.14 );
        float much = smoothstep(110.0, 170.0, height) * (1.0 - sat(burnt)); if (much <= 0.0) return bands_low(c, d, up, to, height, odd, burnt);
        vec3 was = much < 1.0 ? bands_low(c, d, up, to, height, odd, burnt) : c;
        float low = dot(d, up); float dip = sqrt(max(0.0, 1.0 - 25600.0 / ((160.0 + height) * (160.0 + height)))); float over = (low + dip) * 240.0; if (over < -70.0 || over > 60.0) return mix(was, c, much);
        float high = dot(up, to); vec3 a = d - up * low; vec3 b = to - up * high; float near_ = dot(a, b) / max(sqrt(dot(a, a) * dot(b, b)), 0.0001); float dither = odd == 0 ? -0.5 : 0.5;
        float day = smoothstep(-0.56, -0.06, high + 0.16 * near_); float warm = smoothstep(0.55, 0.93, near_) * (1.0 - smoothstep(0.55, 0.88, high)); warm = clamp(floor(warm * 5.0 + 0.5 + 0.5 * dither), 0.0, 5.0) / 5.0;
        int k = max(int(floor(sqrt(max(over, 0.0) / 44.0) * 8.0 + 0.55 * dither + (1.0 - day) * 7.4)), 0); if (k > 7) return mix(was, c, much);
        return mix(was, c * (1.0 - Thick[k]) + mix(Cool[k], Warm[k], warm) * max(Thick[k], 0.35), much);
    }
`;
