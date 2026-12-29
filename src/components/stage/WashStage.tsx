"use client";
import { useEffect, useRef, useState } from "react";
import type { Stage } from "./scene";

const STEPS = [
  { name: "Грязь", at: 20, text: "Пыль, соль и глина держатся на лаке плёнкой. Сухая тряпка возит их по кузову и оставляет царапины." },
  { name: "Пена", at: 40, text: "Густая пена лежит несколько минут и размягчает грязь. Кузов в это время никто не трёт." },
  { name: "Вода", at: 61, text: "Сильная струя уносит песок с лака раньше, чем к нему прикоснётся рукавица." },
  { name: "Свет", at: 82, text: "Сушим мягким полотенцем и проверяем кузов под лампами: на чистом лаке отражение ровное." },
];

/** Фото первого экрана: загруженное владельцем или стандартное, для телефона отдельный кадр */
function Photo({ src, className }: { src: string; className: string }) {
  const cls = `absolute inset-0 size-full object-cover ${className}`;
  if (src) return <img src={src} alt="" className={cls} />;
  return (
    <picture>
      <source media="(max-aspect-ratio: 1/1)" type="image/avif" srcSet="/hero/tall.avif" />
      <source media="(max-aspect-ratio: 1/1)" srcSet="/hero/tall.webp" />
      <source type="image/avif" srcSet="/hero/wide.avif" />
      <img src="/hero/wide.webp" alt="" fetchPriority="high" className={cls} />
    </picture>
  );
}

/** Первый экран с фото, затем мойка: 3D-машина, которой управляет прокрутка */
export function WashStage({ title, photo, children }: { title: string; photo: string; children: React.ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const jump = useRef<(at: number) => void>(() => {});
  const [flat, setFlat] = useState(false); // без 3D: нет WebGL, экономия трафика или просьба не анимировать
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState(-1);

  useEffect(() => {
    const el = root.current!, cv = canvas.current!;
    const saver = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || saver || !document.createElement("canvas").getContext("webgl2")) return setFlat(true);
    let dead = false, stage: Stage | undefined;
    const off: (() => void)[] = [];

    (async () => {
      const small = matchMedia("(max-width: 767px)").matches;
      const [{ createStage }, { gsap }, { ScrollTrigger }] = await Promise.all([import("./scene"), import("gsap"), import("gsap/ScrollTrigger")]);
      if (dead) return;
      stage = await createStage(cv, small);
      if (dead) return stage.dispose();
      gsap.registerPlugin(ScrollTrigger);
      const s = stage.state;
      const portrait = small || innerWidth < innerHeight;
      Object.assign(s, portrait ? { az: 0.7, dist: 6.6, el: 0.13, lift: 0.03 } : { az: 0.84, dist: 7.3, el: 0.07, lift: -0.085 });

      const ctx = gsap.context(() => {
        const cam = { ease: "sine.inOut" };
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: el, start: "top top", end: "bottom bottom", scrub: 0.7,
            onUpdate: ({ progress }) => { const p = progress * 100; setStep(p < 12 ? -1 : p < 30 ? 0 : p < 50 ? 1 : p < 71 ? 2 : 3); },
          },
        });
        const lift = portrait ? 0.1 : 0.13;
        tl.to(".stage-title", { yPercent: -45, opacity: 0, duration: 11 }, 2)
          .to(".stage-hero", { autoAlpha: 0, y: -30, duration: 6 }, 2)
          .to(".hero-move", { scale: 1.1, yPercent: -5, duration: 11 }, 0)
          .to(".stage-photo", { autoAlpha: 0, duration: 6 }, 2)
          .fromTo(cv, { opacity: 0 }, { opacity: 1, duration: 5 }, 6)
          .to(s, { az: 1.12, dist: 7.7, el: 0.12, lift, duration: 18, ...cam }, 4)
          .to(s, { dirt: 1, duration: 17 }, 10)
          // пена: арка идёт от носа к корме
          .to(s, { glow: 0, duration: 3 }, 24)
          .set(s, { arch: 3.6, soft: 1 }, 27.5)
          .to(s, { glow: 1, arch: 3, duration: 2 }, 28)
          .to(s, { power: 1, duration: 1.5 }, 29)
          .to(s, { arch: -2.9, foam: -2.95, duration: 16 }, 30)
          .to(s, { power: 0, glow: 0, duration: 2 }, 45)
          .to(s, { az: 0.86, el: 0.2, dist: 7.9, duration: 18, ...cam }, 29)
          // вода
          .set(s, { arch: 3.4, soft: 0 }, 49)
          .to(s, { glow: 1, power: 1, duration: 2 }, 50)
          .to(s, { arch: -2.9, rinse: -2.95, duration: 17 }, 51)
          .to(s, { power: 0, duration: 2 }, 67)
          .to(s, { az: 1.42, el: 0.1, dist: 7.3, duration: 20, ...cam }, 48)
          // сушка и проверка под лампами: отражения проходят по кузову
          .to(s, { az: 0.42, el: 0.14, dist: 5.7, tz: 0.6, duration: 18, ...cam }, 69)
          .to(s, { glow: 0.35, duration: 4 }, 69)
          .fromTo(s, { dry: 3 }, { dry: -2.95, duration: 14, immediateRender: false }, 74)
          .to(s, { env: 1.1, duration: 26 }, 68)
          // ворота открываются
          .to(s, { light: 1.9, dist: 7.4, tz: 0, duration: 12, ...cam }, 88)
          .set(".stage-day", { visibility: "visible" }, 88)
          .fromTo(".stage-day", { yPercent: 100 }, { yPercent: 0, duration: 11, ease: "power1.in" }, 89)
          .to(".stage-steps, .stage-nav", { autoAlpha: 0, duration: 4 }, 91);
        el.querySelectorAll(".stage-steps > li").forEach((li, i) => {
          const from = [13, 31, 51, 73][i], to = [27, 47, 68, 91][i];
          tl.fromTo(li, { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 3 }, from);
          if (i < 3) tl.to(li, { autoAlpha: 0, y: -30, duration: 2.5 }, to);
        });
        // лампы зажигаются с одним коротким миганием
        gsap.timeline().set(s, { light: 0 }).to(s, { light: 0.8, duration: 0.1 }).to(s, { light: 0.15, duration: 0.08 }).to(s, { light: 1, duration: 0.9, ease: "power2.out" });
        const st = tl.scrollTrigger!;
        jump.current = (at) => scrollTo({ top: st.start + ((st.end - st.start) * at) / 100, behavior: "smooth" });
      }, el);
      off.push(() => ctx.revert());

      const io = new IntersectionObserver(([e]) => (e.isIntersecting ? stage!.play() : stage!.pause()));
      io.observe(el);
      const shift = { duration: 1.1, ease: "power2.out" };
      const px = gsap.quickTo(".hero-move", "x", shift), py = gsap.quickTo(".hero-move", "y", shift);
      const move = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        const x = (e.clientX / innerWidth) * 2 - 1, y = (e.clientY / innerHeight) * 2 - 1;
        stage!.point(x, y); px(x * -14); py(y * -9);
      };
      addEventListener("pointermove", move, { passive: true });
      off.push(() => io.disconnect(), () => removeEventListener("pointermove", move));
      setReady(true);
    })().catch((e) => { console.error("3D-сцена не загрузилась:", e); if (!dead) setFlat(true); });

    return () => { dead = true; off.forEach((f) => f()); stage?.dispose(); };
  }, []);

  const steps = (
    <div className={flat ? "stage-list" : "stage-list pointer-events-none absolute inset-x-0 bottom-[max(28px,env(safe-area-inset-bottom))] md:bottom-12"}>
      <div className="wrap">
        <ol className="stage-steps relative">
          {STEPS.map((x) => <li key={x.name}><strong>{x.name}</strong><p className="mt-3 max-w-[40ch] text-lamp/85 max-md:pr-14 md:mt-5 md:text-lg">{x.text}</p></li>)}
        </ol>
      </div>
    </div>
  );

  return (
    <section ref={root} id="top" className="stage" data-flat={flat || undefined} aria-label="AURA Detail & Wash">
      <div className="stage-pin">
        <h1 className={`stage-title wrap absolute inset-x-0 top-[13svh] text-[clamp(3rem,10.2vw,10rem)] leading-[0.92] !font-medium tracking-[-0.055em] md:top-[11svh] z-[1]`}>{title}</h1>
        <canvas ref={canvas} aria-hidden className={`pointer-events-none absolute inset-0 size-full transition-opacity duration-300 ${ready ? "" : "opacity-0"} ${flat ? "hidden" : ""}`} />
        <div className="stage-photo absolute inset-0" aria-hidden>
          <div className="hero-move absolute -inset-[3%]">
            <Photo src={photo} className="hero-dim" />
            <div className="hero-shade absolute inset-0" />
            <Photo src={photo} className="hero-lit" />
          </div>
          <div className="hero-tint absolute inset-0" />
          <div className="hero-beam absolute inset-y-0 left-0 w-[45%]" />
        </div>
        <div className="absolute inset-x-0 top-0 h-28 bg-linear-to-b from-[#0b0e10]/90 to-transparent" aria-hidden />
        <div className="stage-hero absolute inset-x-0 bottom-0 z-[1] bg-linear-to-t from-[#0b0e10] to-transparent pt-24 pb-[max(20px,env(safe-area-inset-bottom))] md:pb-9">{children}</div>
        {!flat && steps}
        <div className="stage-day stage-only absolute inset-x-0 invisible -bottom-px h-[150%] bg-[linear-gradient(transparent,var(--color-day)_34%)]" aria-hidden />
        <nav className="stage-nav stage-only absolute right-[190px] bottom-6 z-[1] hidden md:block" aria-label="Этапы мойки">
          <ul className={`flex gap-5 transition-opacity duration-300 ${step < 0 ? "opacity-0" : ""}`}>
            {STEPS.map((x, i) => <li key={x.name}><button tabIndex={step < 0 ? -1 : 0} onClick={() => jump.current(x.at)} aria-current={i === step ? "step" : undefined} className={`min-h-9 px-1 transition-colors ${i === step ? "text-lamp" : "text-steel/70 hover:text-lamp"}`}>{x.name}</button></li>)}
          </ul>
        </nav>
      </div>
      {flat && steps}
    </section>
  );
}
