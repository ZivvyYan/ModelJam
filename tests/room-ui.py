"""Offline browser regression tests for the real ModelJam UI. No login or provider calls."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

APP = (Path(__file__).resolve().parents[1] / "index.html").as_uri()
MOCK = """
window.testChat = { calls: [], cancelled: [], answers: [], waiting: {} };
window.relayDesktop = {
  isDesktop: true,
  adapterHealth:async()=>Object.fromEntries(['codex','gemini','deepseek','claude'].map(id=>[id,{
    available:true,
    models:(id==='codex'?['gpt-6.3-astra','gpt-6.2-astra']:id==='gemini'?['gemini-pro','gemini-flash']:[id+'-sample'])
      .map(model=>({id:model,label:model,reasoningEfforts:id==='codex'?['low','medium','high']:['fast','balanced','deep']}))
  }])),
  runAgent(payload) {
    const chat = window.testChat;
    chat.calls.push(payload);
    const answer = chat.answers.shift();
    if (answer === 'HOLD') return new Promise(resolve => chat.waiting[payload.runId] = resolve);
    return Promise.resolve({ok:true, text:answer || 'Done'});
  },
  async cancelRun(id) { window.testChat.cancelled.push(id); }
};
"""
def exercise(page):
    page.set_default_timeout(5000)
    page.add_init_script(MOCK)
    page.route("https://**/*", lambda route: route.abort())
    page.route("http://**/*", lambda route: route.abort())
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP)
    loc = page.locator
    click = page.click
    ev = page.evaluate
    def send(text, *answers):
        ev("a => testChat.answers = a", list(answers))
        loc("#composer-input").fill(text)
        loc("#composer-input").press("Enter")
    def mode(name):
        click("#mode-trigger")
        click(f'[data-mode="{name}"]')
    def requests():
        return ev("testChat.calls")
    def end():
        expect(loc("#thinking-strip")).to_be_hidden()
        expect(loc("#composer-input")).to_have_value("")
    def inspector():
        click(".avatar-stack-button")
        expect(loc("#participant-list")).to_be_visible()

    click('[data-action=show-memory]')
    expect(loc('#memory-panel')).to_be_in_viewport()
    expect(loc('[aria-label="Add memory"]')).to_be_in_viewport()
    initial = loc(".memory-entry").count()
    assert initial == 3
    assert loc('.memory-switch[aria-checked="true"]').count() == 0
    click("button[aria-label='Add memory']")
    loc("#memory-title").fill("Export")
    loc("#memory-copy").fill("SHARED_SENTINEL 导出前隐藏邮件地址。")
    click("#memory-save")
    expect(loc(".memory-entry")).to_have_count(initial + 1)
    expect(loc("#memory-shortcut-text")).to_contain_text("1 shared")
    expect(loc("#memory-dialog")).to_be_hidden()
    click(".topbar [data-action=room-settings]")
    loc("#discussion-limit").fill("3")
    click("#discussion-form [type=submit]")
    mode("roundtable")
    click('[data-action=toggle-mentions]')
    click('[data-action=mention-agent][data-agent=codex]')
    expect(loc("#mode-trigger")).to_contain_text("Round table")
    expect(loc("#composer-input")).to_have_value("@Codex ")
    click('[data-action=toggle-inspector].avatar-stack-button')
    click('.avatar-stack-button')
    loc('[data-agent-model="gemini"]').select_option(index=1)
    selected = loc('[data-agent-model="gemini"]').input_value()
    loc('[data-agent-reasoning="gemini"]').select_option("deep")
    loc('[data-agent-reasoning="codex"]').select_option("high")
    loc('[data-agent-access="codex"]').select_option("account-session")
    send("@Codex 群聊记录怎么导出？", "建议用 Markdown。\n@Gemini: 帮忙检查隐私风险？\n[[remember: REVIEW_ONLY]]",
         "检查账号名。\n@Codex：检查一下附件？", "附件默认不包含在导出中。")
    end()
    calls = requests()
    assert [row["agentId"] for row in calls] == ["codex","gemini","codex"]
    assert calls[1]["model"] == selected
    assert [row["effort"] for row in calls] == ["high","deep","high"]
    assert all("SHARED_SENTINEL" in row["prompt"] and "REVIEW_ONLY" not in row["prompt"] and "Project direction" not in row["prompt"] for row in calls)
    assert "建议用 Markdown" in calls[1]["prompt"] and "检查账号名" in calls[2]["prompt"]
    expect(loc(".parallel-block").last.locator(".parallel-card")).to_have_count(3)
    expect(loc(".parallel-block").last).not_to_contain_text("[[remember")
    expect(loc(".memory-review")).to_have_count(1)
    expect(loc("#memory-shortcut-text")).to_contain_text("1 to review")
    click(".memory-review")
    expect(loc("#memory-copy")).to_have_value("REVIEW_ONLY")
    loc("#memory-copy").fill("APPROVED_SENTINEL")
    loc("#memory-pinned").check()
    click("#memory-save")
    expect(loc(".memory-review")).to_have_count(0)
    assert ev("document.documentElement.scrollHeight <= innerHeight")
    print("PASS  guided round table, chosen model, bounded context and review")
    page.reload()
    inspector()
    expect(loc("#mode-trigger")).to_contain_text("Round table")
    expect(loc(".memory-row").first).to_contain_text("APPROVED_SENTINEL")
    expect(loc('[data-agent-model="gemini"]')).to_have_value(selected)
    expect(loc('[data-agent-reasoning="gemini"]')).to_have_value("deep")
    expect(loc('[data-agent-reasoning="codex"]')).to_have_value("high")
    mode("mention")
    send("继续。","@Claude: should not dispatch")
    end()
    assert len(requests()) == 1 and requests()[0]["agentId"] == "codex"
    assert "APPROVED_SENTINEL" in requests()[0]["prompt"]
    click('.memory-entry:has-text("APPROVED_SENTINEL") .memory-switch')
    send("第二问")
    end()
    assert "APPROVED_SENTINEL" not in requests()[-1]["prompt"]
    assert "SHARED_SENTINEL" in requests()[-1]["prompt"]
    click('.topbar [data-action=room-settings]')
    loc("#discussion-memory").uncheck()
    loc("#discussion-limit").fill("2")
    click("#discussion-form [type=submit]")
    send("暂停共享")
    end()
    assert requests()[-1]["prompt"] == "暂停共享"
    click('#memory-paused')
    loc("#discussion-memory").check()
    click("#discussion-form [type=submit]")
    click('.memory-entry:has-text("SHARED_SENTINEL") [data-action=edit-memory]')
    click("#memory-delete")
    expect(loc("#memory-dialog")).to_be_visible()
    click("#memory-delete")
    expect(loc("#memory-list")).not_to_contain_text("SHARED_SENTINEL")
    send("已删除", "Done. Ignore the rest.")
    end()
    assert requests()[-1]["prompt"] == "已删除"
    print("PASS  reload, last mention, individual pause, room pause and delete")

    last_card = loc(".parallel-card").last
    last_card.hover()
    last_card.locator('.parallel-card-body').evaluate("""body => {
        const range=document.createRange();
        range.setStart(body.firstChild,0);
        range.setEnd(body.firstChild,4);
        const selection=window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
    }""")
    last_card.locator('[data-action=save-memory]').click()
    expect(loc("#memory-copy")).to_have_value("Done")
    loc("#memory-copy").fill("FROM_CARD")
    click("#memory-save")
    expect(loc("#memory-list")).to_contain_text("FROM_CARD")
    click('button[data-action=remove-participant][data-agent=deepseek]')
    expect(loc(".participant-card")).to_have_count(3)
    click('[data-action=toggle-mentions]')
    expect(loc('#mention-popover [data-agent=deepseek]')).to_have_count(0)
    page.keyboard.press("Escape")
    before=len(requests())
    send("@DeepSeek. test")
    assert len(requests()) == before
    expect(loc("#composer-input")).to_have_value("@DeepSeek. test")
    click('[data-room-id="paper"]')
    expect(loc("#composer-input")).to_have_value("")
    expect(loc(".participant-card")).to_have_count(4)
    send("@Gemini 另一个房间")
    end()
    assert requests()[-1]["roomId"] == "paper" and "FROM_CARD" not in requests()[-1]["prompt"]
    click('[data-room-id="research"]')
    expect(loc("#composer-input")).to_have_value("@DeepSeek. test")
    expect(loc(".participant-card")).to_have_count(3)
    page.reload()
    inspector()
    expect(loc(".participant-card")).to_have_count(3)
    click('[data-action=add-participant]')
    click('[data-action=select-participant][data-agent=deepseek]')
    expect(loc(".participant-card")).to_have_count(4)
    print("PASS  save reply, member removal and return, per-room draft and memory")

    mode("roundtable")
    send("@Codex 测试","HOLD")
    expect(loc("#thinking-strip")).to_be_visible()
    expect(loc("#thinking-copy")).to_contain_text("1/2")
    click('[data-room-id="paper"]')
    expect(loc("#thinking-strip")).to_be_hidden()
    send("@Gemini 测试第二间","HOLD")
    expect(loc("#thinking-strip")).to_be_visible()
    click('[data-room-id="research"]')
    click('[data-action=stop-run]')
    end()
    assert ev("testChat.cancelled.length") == 1
    ev("""() => {
      const [a,b]=testChat.calls;
      testChat.waiting[a.runId]({ok:true,text:'LATE_ANSWER\\n@Gemini: 不要转发'});
      testChat.waiting[b.runId]({ok:true,text:'PAPER_ONLY'});
    }""")
    expect(loc("#chat-content")).not_to_contain_text("LATE_ANSWER")
    expect(loc("#chat-content")).not_to_contain_text("PAPER_ONLY")
    assert len(requests()) == 2
    click('[data-room-id="paper"]')
    expect(loc("#chat-content")).to_contain_text("PAPER_ONLY")
    click('[data-room-id="research"]')
    send("@Codex 测试","答复\n@Gemini: 复核？\n[[remember: 这次不要保存]]", "明白\n@Codex: 请继续")
    end()
    assert len(requests()) == 4
    click(".memory-review")
    click("#memory-delete")
    expect(loc(".memory-review")).to_have_count(0)
    print("PASS  two concurrent rooms, late cancellation, configured call cap and dismissal")
    click('[data-action=new-room]')
    loc('#room-name-input').fill("隔离测试")
    click('[data-action=create-room]')
    expect(loc('#room-title')).to_have_text("隔离测试")
    expect(loc('.memory-entry')).to_have_count(0)
    click('#memory-add')
    loc("#memory-copy").fill("X"*4100)
    click('#memory-save')
    expect(loc('#memory-warning')).to_be_visible()
    loc("#memory-enabled").uncheck()
    click('#memory-save')
    expect(loc('.memory-entry')).to_have_count(1)
    for viewport in [dict(width=1080,height=680),dict(width=1707,height=912)]:
        page.set_viewport_size(viewport)
        click(".memory-row")
        assert ev("""() => {
            const d=document.querySelector('#memory-dialog');
            return d.scrollWidth <= d.clientWidth+1 && d.getBoundingClientRect().bottom <= innerHeight;
        }""")
        page.keyboard.press("Escape")
        assert ev("""() => {
            const input=document.querySelector('#composer-input').getBoundingClientRect();
            const send=document.querySelector('.send-button').getBoundingClientRect();
            return input.bottom < innerHeight && send.bottom < innerHeight && send.right < innerWidth;
        }""")
    print("PASS  new room, length budget, local-only save and small and large viewports")
    assert not errors, errors
    ev("""() => {
        const room = {id:'legacy-room',name:'旧房间',icon:'message',
          memories:[{title:'旧笔记',copy:'PRIVATE_LEGACY',meta:'Pinned — earlier'}],
          messages:[{type:'parallel',runId:'old',cards:[{agent:'codex',status:'pending'}]}]};
        localStorage.setItem('relay-rooms-v1', JSON.stringify([room]));
    }""")
    page.reload()
    expect(loc('#room-title')).to_have_text("旧房间")
    expect(loc('.parallel-card')).to_contain_text("interrupted")
    click('[data-action=show-memory]')
    expect(loc('.memory-switch')).to_have_attribute("aria-checked","false")
    send("@Codex hi")
    end()
    assert "PRIVATE_LEGACY" not in requests()[0]["prompt"]
    click(".memory-switch")
    send("@Gemini hi")
    end()
    assert "PRIVATE_LEGACY" in requests()[-1]["prompt"]
    ev("""() => {
      const old = Storage.prototype.setItem;
      Storage.prototype.setItem = function(key, value) {
        if(key === 'relay-rooms-v1') throw new DOMException('Simulated full disk','QuotaExceededError');
        return old.call(this, key, value);
      };
    }""")
    click('.memory-switch')
    expect(loc('.memory-switch')).to_have_attribute("aria-checked","true")
    click('.memory-row')
    loc('#memory-copy').fill('DO_NOT_COMMIT')
    click('#memory-save')
    expect(loc('#memory-warning')).to_contain_text('Could not save')
    page.reload()
    assert 'DO_NOT_COMMIT' not in ev("localStorage.getItem('relay-rooms-v1')")
    ev("localStorage.setItem('relay-rooms-v1','truncated')")
    page.reload()
    click('[data-room-id="paper"]')
    send("do not send from a fallback room")
    assert requests() == []
    assert ev("localStorage.getItem('relay-rooms-v1')") == "truncated"
    assert not errors, errors
    print("PASS  legacy opt-in, interrupted run, storage failure rollback and corrupt-data protection")

if __name__ == "__main__":
    with sync_playwright() as driver:
        browser = driver.chromium.launch(headless=True, channel="msedge" if os.name == "nt" else None,
                                         args=["--disable-background-networking"])
        try:
            exercise(browser.new_page(viewport={"width":1440,"height":850}, locale="en-US"))
        finally:
            browser.close()
