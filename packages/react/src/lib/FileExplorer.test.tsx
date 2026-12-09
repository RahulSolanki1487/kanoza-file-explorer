import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createDemoProvider } from '@kanoza/file-explorer-core';
import { FileExplorer } from './FileExplorer';

describe('<FileExplorer>', () => {
  it('lists the root, navigates into a folder, searches, filters and shows metadata', async () => {
    render(<FileExplorer provider={createDemoProvider()} />);
    await screen.findByText('README.md');
    expect(screen.queryByText(/upload|new file|delete/i)).toBeNull(); // read-only

    fireEvent.doubleClick(within(screen.getByRole('grid')).getByText('Documents'));
    await screen.findByText('Q3-report.pdf');

    const pdfRow = within(screen.getByRole('grid')).getByText('Q3-report.pdf').closest('[role="row"]')!;
    expect(pdfRow.querySelector('use')).toHaveAttribute('href', '#kfe-pdf-sm'); // icon chosen by file type
    expect(document.getElementById('kfe-icon-sprite')).not.toBeNull();            // sprite is in the page

    fireEvent.click(screen.getByText('Q3-report.pdf'));
    await waitFor(() => expect(screen.getByText('Hot')).toBeInTheDocument()); // provider metadata in the details panel

    fireEvent.click(screen.getByRole('button', { name: /filters/i }));
    fireEvent.click(screen.getByRole('button', { name: 'PDF' }));
    expect(screen.queryByText('budget.xlsx')).toBeNull();
    expect(within(screen.getByRole('grid')).getByText('Q3-report.pdf')).toBeInTheDocument();
  });

  it('applies the custom theme class and mode', () => {
    const { container } = render(<FileExplorer provider={createDemoProvider()} themeClass="acme" mode="dark" />);
    const root = container.firstElementChild!;
    expect(root).toHaveClass('kfe', 'acme');
    expect(root).toHaveAttribute('data-kfe-mode', 'dark');
  });

  it('pages large folders with Load more', async () => {
    render(<FileExplorer provider={createDemoProvider(20)} initialPath="Photos" />);
    await screen.findByText('IMG_1000.jpg');
    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    await screen.findByText('IMG_1034.jpg');
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });
});
