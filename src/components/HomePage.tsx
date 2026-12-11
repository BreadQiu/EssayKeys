import { countWords, essays } from "../data/essays";
import { PracticeControls, type PracticeControlProps } from "./PracticeControls";

type HomePageProps = {
  onSelectEssay: (id: string) => void;
  controls: PracticeControlProps;
};

export function HomePage({
  onSelectEssay,
  controls,
}: HomePageProps) {
  return (
    <div className="home-page">
      <header className="app-header home-header">
        <div className="app-header-inner">
          <h1 className="wordmark">EssayKeys</h1>
          <PracticeControls {...controls} />
        </div>
      </header>

      <main className="home-main skip-target" id="main-content" tabIndex={-1}>
        <section className="home-intro" aria-labelledby="home-heading">
          <h2 id="home-heading">选择一篇文章</h2>
        </section>

        <div className="essay-list">
          {essays.map((essay) => (
            <article
              className={`essay-row${essay.isExperiment ? " experiment" : ""}`}
              key={essay.id}
            >
              <div className="essay-card-copy">
                {essay.isExperiment ? (
                  <p className="essay-label">实验短文</p>
                ) : null}
                <h3>{essay.title}</h3>
              </div>
              <p className="essay-meta">约 {countWords(essay)} 词</p>
              <button
                className="start-button"
                type="button"
                onClick={() => onSelectEssay(essay.id)}
                aria-label={`开始练习：${essay.title}`}
              >
                开始
              </button>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
