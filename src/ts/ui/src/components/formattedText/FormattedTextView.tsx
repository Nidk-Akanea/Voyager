// Shows a formatted text (ADR-0022): only these elements can appear, whatever the server gives, since nothing is read as
// HTML.
import { makeStyles, tokens } from '@fluentui/react-components';
import { Fragment, type ReactNode } from 'react';

import { FormattedBlockKind, type FormattedBlock, type FormattedRun, type FormattedText } from '@voyager/grpc-client';

import { groupBlocks } from './blocks';

const useStyles = makeStyles({
  text: {
    // Several spaces stay as written, and a long address breaks instead of widening the page.
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
    '& p': { margin: 0, minHeight: tokens.lineHeightBase300 },
    '& ul, & ol': { margin: 0, paddingLeft: tokens.spacingHorizontalXXL },
  },
});

export function FormattedTextView({ text }: { readonly text: FormattedText }) {
  const styles = useStyles();
  return (
    <div className={styles.text}>
      {groupBlocks(text.blocks).map((group, index) => {
        // The blocks have no identity: their place is all that tells them apart.
        const items = group.blocks.map((block, place) => <li key={place}>{runsOf(block)}</li>);
        switch (group.kind) {
          case FormattedBlockKind.BULLET_ITEM:
            return <ul key={index}>{items}</ul>;
          case FormattedBlockKind.NUMBERED_ITEM:
            return <ol key={index}>{items}</ol>;
          // Also the kinds of a newer server: their text is still worth reading.
          default:
            return <p key={index}>{group.blocks.map(runsOf)}</p>;
        }
      })}
    </div>
  );
}

function runsOf(block: FormattedBlock): ReactNode {
  return block.runs.map((run, place) => <Fragment key={place}>{lookOf(run)}</Fragment>);
}

function lookOf(run: FormattedRun): ReactNode {
  const text = run.italic ? <em>{run.text}</em> : run.text;
  return run.bold ? <strong>{text}</strong> : text;
}
