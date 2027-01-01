/* Wellbeing in Full: one public blog page. The text is in wellbeing-blogs.js. */
function CwBlogLinks({ blogs }) {
  return (
    <ul className="cw-reads">
      {blogs.map((b) => <li key={b.slug}><a href={`/wellbeing-in-full/${b.slug}`}>{b.title}</a></li>)}
    </ul>
  );
}

function CwBlogBlock({ block }) {
  if (block.h) return <h2 className="cw-h2">{block.h}</h2>;
  if (block.steps) return <ol>{block.steps.map((s) => <li key={s}>{s}</li>)}</ol>;
  return <p>{block}</p>;
}

function WellbeingBlogPage({ slug }) {
  const all = window.CW_BLOGS;
  const at = all.findIndex((b) => b.slug === slug);
  const blog = all[at];
  /* The next three, going back to the first after the last. */
  const next = [1, 2, 3].map((n) => all[(at + n) % all.length]);
  return (
    <div className="site cw-site">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Nav active="wellbeing" variant="light" quiet />
      <main id="main-content" className="cw">
        <article className="cw-panel cw-panel--white cw-article">
          <p><a className="cw-tap" href="/wellbeing-in-full">Wellbeing in Full</a></p>
          <h1 className="cw-article__title">{blog.title}</h1>
          {blog.image && (
            <img className="cw-article__img" src={blog.image.src} width={blog.image.width}
              height={blog.image.height} alt={blog.image.alt} />
          )}
          {blog.body.map((block, i) => <CwBlogBlock key={i} block={block} />)}
          <p className="cw-article__note">
            This is general wellbeing information, not a diagnosis. If you’re worried about your health or
            wellbeing, talk to your GP. In an emergency in Australia, call <a href="tel:000">000</a>. Lifeline
            is on <a href="tel:131114">13 11 14</a>, any time.
          </p>
        </article>

        <div className="cw-pair">
          <section className="cw-panel cw-panel--sea" aria-labelledby="cw-about">
            <h2 id="cw-about" className="cw-h2">About Wellbeing in Full</h2>
            <p className="cw-body">{blog.about}</p>
            <p><a className="cw-btn" href="/wellbeing-in-full#register-interest">Register your interest</a></p>
          </section>
          <section className="cw-panel cw-panel--white" aria-labelledby="cw-more">
            <h2 id="cw-more" className="cw-h2">More to read</h2>
            <CwBlogLinks blogs={next} />
            <p><a className="cw-tap" href="/wellbeing-in-full#blog">See all eight</a></p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}

Object.assign(window, { CwBlogLinks, WellbeingBlogPage });
