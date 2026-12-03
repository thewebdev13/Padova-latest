        {showDraftsFilter ? (
          <div className="list-block list-enter intake-drafts-view">
            <div className="intake-draft-grid">
              {(() => {
                if (!filteredDrafts.length) {
                  return (
                    <p className="intake-draft-empty">
                      {draftQuery.trim()
                        ? 'No drafts match this search.'
                        : 'No drafts in this filter. Try All, or create one from Intake.'}
                    </p>
                  );
                }
                const draftPager = pageSlice<R>(filteredDrafts, draftPage, 8);
                return draftPager.items.map((draft: R) => {
                  const title =
                    draft.display_title ??
                    (draft.kind === 'voucher_sale' ? draft.summary : draft.title) ??
                    'Untitled draft';
                  const metaValue = (value: unknown, empty = '—') => {
                    const t = String(value ?? '').trim();
                    return t || empty;
                  };
                  const ProductIcon = draftProductIcon(draft.intake_product);
                  const ChannelIcon = draftChannelIcon(draft);
                  const channelLabel =
                    draft.kind === 'voucher_sale'
                      ? 'Voucher sale'
                      : draft.kind === 'historical_booking'
                        ? 'Historical'
                        : intakeChannelBadge(draft.intake_source);
                  return (
                    <article key={draft.id} className="intake-draft-card">
                      <div className="intake-draft-card-top">
                        <span className="intake-draft-badge">
                          <ChannelIcon size={11} aria-hidden />
                          {channelLabel}
                        </span>
                        {draft.intake_confidence === 'low' && (
                          <span className="intake-draft-badge intake-draft-badge-warn">
                            Needs review
                          </span>
                        )}
                        {draft.intake_ai_generated && (
                          <span className="intake-draft-badge intake-draft-badge-ai">AI</span>
                        )}
                        {draft.intake_pattern && (
                          <span className="intake-draft-badge intake-draft-badge-pattern">
                            Pattern
                          </span>
                        )}
                        <button
                          type="button"
                          className="btn small ghost intake-draft-copy-link"
                          aria-label={`Copy link for ${title}`}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            const p = workspaceRecordUrl('draft', draft.id);
                            if (p) void copyWorkspacePath(p);
                          }}
                        >
                          Copy link
                        </button>
                        {canAction('booking_draft') && (
                          <details
                            className="intake-draft-menu"
                            onClick={(e) => e.stopPropagation()}
                            onToggle={(e) => {
                              const open = (e.currentTarget as HTMLDetailsElement).open;
                              if (!open) return;
                              document
                                .querySelectorAll('details.intake-draft-menu[open]')
                                .forEach((el) => {
                                  if (el !== e.currentTarget)
                                    (el as HTMLDetailsElement).open = false;
                                });
                            }}
                          >
                            <summary
                              className="intake-draft-menu-trigger"
                              aria-label="Draft actions"
                            >
                              <MoreVertical size={16} aria-hidden />
                            </summary>
                            <div className="intake-draft-menu-panel" role="menu">
                              <button
                                type="button"
                                className="intake-draft-menu-item danger"
                                role="menuitem"
                                disabled={busy}
                                onClick={async (e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  const root = (e.currentTarget as HTMLElement).closest(
                                    'details',
                                  );
                                  if (root) (root as HTMLDetailsElement).open = false;
                                  const label = title || 'this draft';
                                  const ok = await askConfirm({
                                    title: 'Delete draft?',
                                    message: `Delete “${String(label).slice(0, 80)}”?`,
                                    confirmLabel: 'Delete',
                                    cancelLabel: 'Cancel',
                                    tone: 'danger',
                                  });
                                  if (!ok) return;
                                  setBusy(true);
                                  try {
                                    await command('booking_draft_delete', {
                                      draft_id: draft.id,
                                    });
                                    setSelected(null);
                                    setDetail(null);
                                    await refresh();
                                    setToast('Draft removed.');
                                  } catch (err) {
                                    setError((err as Error).message);
                                  } finally {
                                    setBusy(false);
                                  }
                                }}
                              >
                                <Trash2 size={14} aria-hidden />
                                Delete draft
                              </button>
                            </div>
                          </details>
                        )}
                      </div>
                      <button
                        type="button"
                        className="intake-draft-card-open"
                        onClick={async () => {
                          document
                            .querySelectorAll('details.intake-draft-menu[open]')
                            .forEach((el) => {
                              (el as HTMLDetailsElement).open = false;
                            });
                          try {
                            if (
                              draft.kind === 'voucher_sale' ||
                              draft.kind === 'historical_booking'
                            ) {
                              await openRecord('draft', draft.id);
                              return;
                            }
                            const response = await fetch(
                              `/api/state?type=draft&id=${encodeURIComponent(draft.id)}`,
                              { cache: 'no-store' },
                            );
                            if (!response.ok) throw new Error('Unable to open this draft');
                            const loaded = await response.json();
                            if (
                              draftKind({
                                summary: loaded.entry?.summary,
                                historical_status:
                                  loaded.entry?.itinerary?.historical_reconciliation_status,
                              }) !== 'booking'
                            ) {
                              setSelected({ type: 'draft', id: loaded.id });
                              setDetail(loaded);
                            } else
                              action('booking', {
                                ...loaded.entry,
                                draft_id: loaded.id,
                                intake_apply_on_open: true,
                                intake_provenance: loaded.entry?.intake_provenance,
                                recovery_paste:
                                  loaded.entry?.intake_raw_text ||
                                  loaded.entry?.recovery_paste ||
                                  undefined,
                              });
                          } catch (e) {
                            setError((e as Error).message);
                          }
                        }}
                      >
                        <div className="intake-draft-card-heading">
                          <span className="intake-draft-product-icon" aria-hidden>
                            <ProductIcon size={16} />
                          </span>
                          <strong className="intake-draft-card-title">{title}</strong>
                        </div>
                        {(draft.intake_from ||
                          draft.intake_subject ||
                          draft.intake_mailbox ||
                          draft.intake_filename) && (
                          <p className="intake-draft-provenance">
                            {formatIntakeProvenanceLine({
                              source: draft.intake_source,
                              from_address: draft.intake_from,
                              subject: draft.intake_subject,
                              mailbox: draft.intake_mailbox,
                              filename: draft.intake_filename,
                            })}
                          </p>
                        )}
                        {(() => {
                          const missingLine = formatIntakeMissingSummary(draft.intake_missing);
                          return missingLine ? (
                            <p className="intake-draft-missing">{missingLine}</p>
                          ) : null;
                        })()}
                        <dl className="intake-draft-meta">
                          <div>
                            <dt>Customer</dt>
                            <dd>
                              {metaValue(
                                draft.intake_customer,
                                draft.intake_source ? '—' : 'Not linked yet',
                              )}
                            </dd>
                          </div>
                          <div>
                            <dt>Product</dt>
                            <dd>{metaValue(draft.intake_product)}</dd>
                          </div>
                          <div>
                            <dt>Route</dt>
                            <dd>{metaValue(draft.intake_route)}</dd>
                          </div>
                          <div>
                            <dt>Travel</dt>
                            <dd>{metaValue(draft.intake_travel_start)}</dd>
                          </div>
                          <div>
                            <dt>PNR</dt>
                            <dd>{metaValue(draft.intake_pnr)}</dd>
                          </div>
                          <div className="intake-draft-meta-sale">
                            <dt>Sale</dt>
                            <dd>
                              {draft.intake_sale != null && draft.intake_sale !== ''
                                ? `$${draft.intake_sale}`
                                : '—'}
                            </dd>
                          </div>
                        </dl>
                        <span className="intake-draft-action">
                          {draft.kind === 'voucher_sale'
                            ? 'Review voucher'
                            : draft.kind === 'historical_booking'
                              ? 'View details'
                              : draft.intake_source
                                ? 'Continue intake'
                                : 'Continue draft'}
                          <ArrowRight size={13} aria-hidden />
                        </span>
                      </button>
                    </article>
                  );
                });
              })()}
            </div>
            {filteredDrafts.length > 0 &&
              (() => {
                const draftPager = pageSlice<R>(filteredDrafts, draftPage, 8);
                return (
                  <div className="intake-draft-pager">
                    <ListPager
                      page={draftPager.page}
                      totalPages={draftPager.totalPages}
                      total={draftPager.total}
                      from={draftPager.from}
                      to={draftPager.to}
                      onPage={(p) => {
                        setDraftPage(p);
                        document
                          .querySelector('.intake-drafts-view')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      label="drafts"
                    />
                  </div>
                );
              })()}
          </div>
        ) : busy && !bookingRows.length && !showVoucherSales ? (
          <ListSkeleton rows={8} columns={6} label="Loading bookings" />
        ) : showVoucherSales ? (
          (() => {
            const salePager = pageSlice(voucherSaleRows, bookingPage, DEFAULT_LIST_PAGE_SIZE);
            return (
              <div className="list-block list-enter">
                <Card title="Voucher / asset sales" count={voucherSaleRows.length}>
                  {transactionTable(salePager.items)}
                </Card>
                <ListPager
                  page={salePager.page}
                  totalPages={salePager.totalPages}
                  total={salePager.total}
                  from={salePager.from}
                  to={salePager.to}
                  onPage={setBookingPage}
                  label="sales"
                />
              </div>
            );
          })()
        ) : (
          (() => {
            const bookingPager = pageSlice(bookingRows, bookingPage, DEFAULT_LIST_PAGE_SIZE);
            return (
              <div className="list-block list-enter">
                <Card title="Bookings" count={bookingRows.length}>
                  {!bookingRows.length ? (
                    bookingPrimaryFilter === 'Needs dates' ? (
                      <ListEmpty>
                        No live bookings tagged Missing dates. Open the Drafts filter to continue
                        undated drafts (never invent a day).
                      </ListEmpty>
                    ) : (
                      <ListEmpty>No bookings match these filters.</ListEmpty>
                    )
                  ) : (
                    bookingTable(bookingPager.items, { layout: 'home' })
                  )}
                </Card>
                {bookingRows.length ? (
                  <ListPager
                    page={bookingPager.page}
                    totalPages={bookingPager.totalPages}
                    total={bookingPager.total}
                    from={bookingPager.from}
                    to={bookingPager.to}
                    onPage={setBookingPage}
                    label="bookings"
                  />
                ) : null}
              </div>
            );
          })()
        )}