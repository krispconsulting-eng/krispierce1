/* Wellbeing in Full: one blog page. The text comes from wellbeing-blogs.js. */
function CwBlogLinks({ except }) {
  return (
    <ul className="cw-reads">
      {window.CW_BLOGS.filter((b) => b.slug !== except).map((b) => (
        <li key={b.slug}><a href={`/wellbeing-in-full/${b.slug}`}>{b.title}</a></li>
      ))}
    </ul>
  );
}

function WellbeingBlogPage({ slug }) {
  const blog = window.CW_BLOGS.find((b) => b.slug === slug);
  return (
    <div className="site cw-site">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Nav active="wellbeing" variant="light" quiet />
      <main id="main-content" className="cw">
        <article className="cw-panel cw-panel--white cw-article">
          <p><a className="cw-tap" href="/wellbeing-in-full">Wellbeing in Full</a></p>
          <h1 className="cw-article__title">{blog.title}</h1>
          {blog.body.map((p) => <p key={p}>{p}</p>)}
        </article>

        <div className="cw-pair">
          <section className="cw-panel cw-panel--sea" aria-labelledby="cw-next">
            <h2 id="cw-next" className="cw-h2">Wellbeing in Full</h2>
            <p className="cw-body">It isn't open yet. Register your interest and be the first to hear when it is.</p>
            <p><a className="cw-btn" href="/wellbeing-in-full#register-interest">Register your interest</a></p>
          </section>
          <section className="cw-panel cw-panel--white" aria-labelledby="cw-more">
            <h2 id="cw-more" className="cw-h2">More to read</h2>
            <CwBlogLinks except={slug} />
            <p><a className="cw-tap" href="/wellbeing-in-full#support">Need support now?</a></p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}

Object.assign(window, { CwBlogLinks, WellbeingBlogPage });
