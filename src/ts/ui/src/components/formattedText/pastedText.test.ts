// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

import { FormattedBlockKind } from '@voyager/grpc-client';

import { cleanPastedHtml, readPastedHtml } from './pastedText';

const MARKERS: ReadonlyMap<FormattedBlockKind, string> = new Map([
  [FormattedBlockKind.BULLET_ITEM, '- '],
  [FormattedBlockKind.NUMBERED_ITEM, '# '],
]);

/** The blocks in short: `-` and `#` for the lines of lists, `*` around bold, `_` around italics. */
function read(html: string): string[] {
  return readPastedHtml(html).map(({ kind, runs }) => {
    const text = runs
      .map((run) => (run.italic ? `_${run.text}_` : run.text))
      .map((shown, index) => (runs[index]?.bold === true ? `*${shown}*` : shown))
      .join('');
    return `${MARKERS.get(kind) ?? ''}${text}`;
  });
}

describe('readPastedHtml', () => {
  it('keeps bold, italics and lists, and loses everything else', () => {
    expect(
      read(
        '<h2 style="color:red">Kayak</h2><p style="font-family:Arial">Prix : <b>15 <i>€</i></b>, ' +
          '<a href="https://example.org">le site</a><img src="x.png" alt="photo"></p>' +
          '<ul><li>Le matin</li><li><p>En juillet</p></li></ul><ol start="4"><li>Réserver</li></ol>',
      ),
    ).toEqual(['Kayak', 'Prix : *15 **_€_*, le site', '- Le matin', '- En juillet', '# Réserver']);
  });

  it('runs and loads nothing', () => {
    const run = vi.fn();
    vi.stubGlobal('pasted', run);
    expect(
      read('<script>pasted()</script><style>p{}</style><p onclick="pasted()">a</p><img src=x onerror="pasted()">'),
    ).toEqual(['a']);
    expect(run).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('makes a block of each line, and keeps the empty ones', () => {
    expect(read('<p>a<br>b</p><p><br></p><p></p><p>&nbsp;</p><div>c<div>d</div>e</div>')).toEqual([
      'a',
      'b',
      '',
      '',
      '',
      'c',
      'd',
      'e',
    ]);
    expect(read('<pre>a\n  b\n\nc</pre>')).toEqual(['a', '  b', '', 'c']);
  });

  it('reads the spaces as a browser shows them', () => {
    expect(read('<p>\n  Prix <b> 15</b>\n  euros\u00a0! </p>\n <p>b</p>')).toEqual(['Prix *15* euros\u00a0! ', 'b']);
  });

  it('puts the lines of a nested list in the main one', () => {
    expect(read('<ul><li>a<ul><li>b<ol><li>c</li></ol></li></ul></li><ul><li>d</li></ul><li>e</li></ul>')).toEqual([
      '- a',
      '- b',
      '# c',
      '- d',
      '- e',
    ]);
  });

  it('makes a line of each row of a table', () => {
    expect(
      read('<table><tr><th>Kayak</th><th>Prix</th></tr><tr><td>Demi-journée</td><td>15</td></tr></table>'),
    ).toEqual(['Kayak Prix', 'Demi-journée 15']);
  });

  it('reads the lists of Word, written as paragraphs', () => {
    const item = (marker: string, text: string, style = 'mso-list:l0 level1 lfo1') =>
      `<p class=MsoListParagraph style='text-indent:-18.0pt;${style}'><![if !supportLists]><span style='font-family:Symbol;` +
      `mso-list:Ignore'>${marker}<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp; </span></span><![endif]>${text}</p>`;
    expect(
      read(
        `<html><head><style>p {}</style></head><body>${item('·', '<b>Le matin</b>')}${item('o', 'Tôt', 'mso-list:l0 level2 lfo1')}` +
          `${item('1.', 'Réserver')}${item('b)', 'Payer')}<p class=MsoNormal>Fin<o:p></o:p></p></body></html>`,
      ),
    ).toEqual(['- *Le matin*', '- Tôt', '# Réserver', '# Payer', 'Fin']);
  });

  it('takes no paragraph without a marker for a list', () => {
    expect(read("<p style='mso-list:none'>a</p>")).toEqual(['a']);
  });

  it('adds no line for the one a browser puts after what it copies', () => {
    expect(read('<p>a</p><br class="Apple-interchange-newline">')).toEqual(['a']);
  });

  it('reads the styles of Google Docs, whose text is all in a <b> that is not bold', () => {
    expect(
      read(
        '<b style="font-weight:normal;" id="docs-internal-guid-1"><p><span style="font-weight:400">a </span>' +
          '<span style="font-weight:700;font-style:italic">b</span></p></b>',
      ),
    ).toEqual(['a *_b_*']);
  });
});

describe('cleanPastedHtml', () => {
  it('gives the editor nothing but paragraphs, lists, bold and italics', () => {
    expect(cleanPastedHtml('<div>a &lt;b&gt; &amp; <b><i>c</i></b></div><ul><li>d</li><li>e</li></ul>')).toBe(
      '<p data-pm-slice="1 3 []">a &lt;b&gt; &amp; <strong><em>c</em></strong></p><ul><li><p>d</p></li><li><p>e</p></li></ul>',
    );
    expect(cleanPastedHtml('<ol><li>f</li></ol>')).toBe('<ol data-pm-slice="3 3 []"><li><p>f</p></li></ol>');
    expect(cleanPastedHtml('<img src="x.png">')).toBe('');
  });
});
