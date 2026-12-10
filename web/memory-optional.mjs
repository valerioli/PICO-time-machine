export function optionalProps(read, play) {
    let active = null;
    const find = kind => read().find(prop => prop.id === kind);
    const clamp = value => Math.max(0, Math.min(1, value));

    function begin(kind) {
        const prop = find(kind);
        if (!prop) return false;
        if (active) active.prop.reset();
        active = { prop, amount: 0, angle: 0 };
        return true;
    }

    function progress(kind, amount) {
        if (active?.prop.id !== kind) return;
        active.amount = clamp(amount);
        active.prop.step(active.amount);
    }

    function finish(kind, cancelled) {
        if (active?.prop.id !== kind) return false;
        const { prop, amount } = active;
        active = null;
        if (cancelled || amount < .86) {
            prop.reset();
        } else {
            prop.finish();
            play(prop.sound, prop.part, .71);
        }
        return true;
    }

    return {
        targets: () => read().map(prop => ({part: prop.part, kind: prop.id, hand: prop.hand, quiet: true})),
        find,
        begin,
        progress,
        finish,
        press(kind) {
            if (!begin(kind)) return false;
            progress(kind, 1);
            return finish(kind, false);
        },
        turn(kind, radians) {
            if (active?.prop.id !== kind) return;
            active.angle += radians;
            progress(kind, Math.abs(active.angle) / (active.prop.hand.travel ?? .8));
        },
        move(kind, dx, dy, multiplier) {
            const prop = active?.prop;
            if (prop?.id !== kind) return;
            const [right, up] = prop.pointerAxis ?? [1, 0];
            const distance = dx * right + dy * up;
            progress(kind, distance * multiplier);
        },
        cancel() {
            if (active) finish(active.prop.id, true);
        }
    };
}
