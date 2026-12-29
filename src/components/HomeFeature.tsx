import { homeFeature } from '@/data/home-feature';

/** 「卷首」展板的渲染体。是否展示由 src/data/home-boards.ts 的时间窗与开关决定。 */
export default function HomeFeature() {
  const { kicker, title, image, parts } = homeFeature;

  return (
    <section className="home-feature" aria-labelledby="home-feature-title">
      <div className="wrap home-feature__inner">
        <figure className="home-feature__poster">
          <img
            src={image.src}
            alt={image.alt}
            width={image.width}
            height={image.height}
            fetchPriority="high"
          />
        </figure>
        <div className="home-feature__body">
          <div className="home-feature__kicker"><span>{kicker}</span></div>
          <h2 id="home-feature-title" className="home-feature__title">{title}</h2>
          <div className="home-feature__poem">
            {parts.map((part, partIndex) => (
              <div className="hf-part" key={partIndex}>
                <div className="hf-verse">
                  {part.lines.map((line, lineIndex) => (
                    <p
                      key={lineIndex}
                      className={lineIndex >= part.highlightFrom ? 'hf-line hf-line--strong' : 'hf-line'}
                    >
                      {line}
                    </p>
                  ))}
                </div>
                <p className="hf-refrain">
                  {part.refrain.map((line, lineIndex) => (
                    <span key={lineIndex}>{line}</span>
                  ))}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
