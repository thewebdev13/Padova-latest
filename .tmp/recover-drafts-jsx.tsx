        {showDraftsFilter ? (
          (() => {
            const draftPager = pageSlice<R>(filteredDrafts, draftPage, DEFAULT_LIST_PAGE_SIZE);
            const moneyCell = (cents: number | null, blank: 'incomplete' | 'dash') =>
              cents == null ? (
                blank === 'dash' ? (
                  <span className="muted">—</span>
                ) : (
                  <span className="list-status-incomplete">Incomplete</span>
                )
              ) : (
                money(cents)
              );
            return (
              <div className="list-block list-enter" data-draft-table="bookings">
                <Card title="Drafts" count={filteredDrafts.length}>
                  {!filteredDrafts.length ? (
                    <ListEmpty>
                      {draftQuery.trim()
                        ? 'No drafts match this search.'
                        : 'No drafts in this filter.'}
                    </ListEmpty>
                  ) : (
                    <div className="table-wrap booking-table booking-table-home">
                      <table>
                        <thead>
                          <tr>
                            <th>Customer</th>
                            <th>Booking</th>
                            {canSale && <th className="money">Sale</th>}
                            {canCosts && <th className="money">Cost</th>}
                            {canSale && <th className="money">Paid</th>}
                            {canSale && <th className="money">Balance</th>}
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {draftPager.items.map((draft: R) => {
                            const customer =
                              String(draft.intake_customer || draft.customer_name || '').trim() ||
                              '—';
                            const summary = draftListBookingSummary(draft);
                            const sourceChip = draftListSourceChip(draft.intake_source);
                            const status = draftListStatusLabel(draft);
                            const statusTone =
                              status === 'Missing dates' || status === 'Needs review'
                                ? 'amber'
                                : 'gray';
                            const saleCents = draftListSaleCents({
                              sale_cents: draft.sale_cents,
                              sale: draft.sale_cents == null ? draft.intake_sale : undefined,
                            });
                            const costCents = draftListCostCents({ cost: draft.cost_cents });
                            const paidCents = draftListPaidCents({ paid: draft.paid_cents });
                            const continueLabel =
                              draft.kind === 'voucher_sale'
                                ? 'Review voucher'
                                : draft.kind === 'historical_booking'
                                  ? 'View details'
                                  : 'Continue draft';
                            return (
                              <tr
                                key={draft.id}
                                className="clickable"
                                data-draft-status={status}
                                data-draft-sale={saleCents == null ? '' : String(saleCents)}
                                title={continueLabel}
                                onClick={() => void openDraftFromSearch(draft)}
                              >
                                <td>
                                  <div className="booking-home-stack">
                                    <strong title={customer}>{customer}</strong>
                                  </div>
                                </td>
                                <td>
                                  <div className="booking-home-stack">
                                    <strong className="booking-home-trip" title={summary.title}>
                                      {summary.title}
                                    </strong>
                                    {summary.subline || sourceChip ? (
                                      <small>
                                        {summary.subline}
                                        {sourceChip ? (
                                          <>
                                            {summary.subline ? ' · ' : null}
                                            <Badge tone="gray">{sourceChip}</Badge>
                                          </>
                                        ) : null}
                                      </small>
                                    ) : null}
                                  </div>
                                </td>
                                {canSale && <td className="money">{moneyCell(saleCents, 'incomplete')}</td>}
                                {canCosts && (
                                  <td className="money">{moneyCell(costCents, 'incomplete')}</td>
                                )}
                                {canSale && <td className="money">{moneyCell(paidCents, 'dash')}</td>}
                                {canSale && (
                                  <td className="money">
                                    <span className="list-status-incomplete">Incomplete</span>
                                  </td>
                                )}
                                <td>
                                  <div className="booking-home-status">
                                    <Badge tone={statusTone}>{status}</Badge>
                                    {canAction('booking_draft') ? (
                                      <button
                                        type="button"
                                        className="btn small ghost"
                                        aria-label={`Delete draft ${customer}`}
                                        disabled={busy}
                                        onClick={async (e) => {
                                          e.preventDefault();
                                          e.stopPropagation();
                                          const ok = await askConfirm({
                                            title: 'Delete draft?',
                                            message: `Delete “${String(summary.title).slice(0, 80)}”?`,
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
                                      </button>
                                    ) : null}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
                {filteredDrafts.length ? (
                  <ListPager
                    page={draftPager.page}
                    totalPages={draftPager.totalPages}
                    total={draftPager.total}
                    from={draftPager.from}
                    to={draftPager.to}
                    onPage={setDraftPage}
                    label="drafts"
                  />
                ) : null}
              </div>
            );
          })()
