/* global indexedDB, sessionStorage, localStorage, navigator, AudioBufferSourceNode */
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { chromium } from "@playwright/test";
import { preview } from "vite";

const production = process.argv.includes("--production");
const server = production ? null : await preview({ preview: {port: 4176, strictPort: true, host: "127.0.0.1"} });
const url = production ? "https://speak.byokey-lab.com/" : "http://127.0.0.1:4176/";
const browser = await chromium.launch({args:["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"]});
try {
  for (const width of [375, 1280]) {
    const page = await browser.newPage({viewport:{width,height:800}});
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    let frames = 0, setup, request, replied = false;
    let active, connections = 0, collections = 0, opener;
    let submissions = 0;
    const mistake = width === 375 ? "I coffee." : "Blue car.";
    let followUps = 0;
    const send = frame => active.send(JSON.stringify(frame));
    await page.routeWebSocket("wss://generativelanguage.googleapis.com/**", socket => {
      active = socket;
      connections++;
      socket.onMessage(raw => {
        const data = JSON.parse(raw);
        if (data.setup) {
          setup = data.setup;
          socket.send(Buffer.from(JSON.stringify({setupComplete:{}})));
        }
        if (data.realtimeInput?.text || data.clientContent) {
          opener = data.realtimeInput?.text ?? data.clientContent.turns[0].parts[0].text;
          if (connections === 1) assert.equal(opener.includes("日本語だけで"),width === 375);
          if (opener.includes("Words match in the transcript")) {
            assert.equal(submissions,2);
            const cue = width === 375 ? "続けて次のフレーズにいこう。" : "もう一度やろう。";
            send({serverContent:{outputTranscription:{text:cue},turnComplete:true}});
            return;
          }
          if (opener.includes("Speak ONLY the English example")) {
            followUps++;
            assert.ok(followUps <= 2);
            assert.ok(opener.includes(width === 375 ? "NEW passage" : "verbatim"));
            const text = width === 375 ? "It was raining all morning." : followUps === 1 ? "もう一度やろう。" : "I love coffee.";
            send({serverContent:{outputTranscription:{text},turnComplete:true}});
            return;
          }
          const shadow = setup.realtimeInputConfig.activityHandling === "NO_INTERRUPTION";
          socket.send(JSON.stringify({serverContent:{outputTranscription:{text:shadow ? "お手本です" : "Hello!"},turnComplete:!shadow}}));
        }
        if (data.realtimeInput?.audio) {
          assert.equal(Buffer.from(data.realtimeInput.audio.data,"base64").length,1280);
          assert.notEqual(setup.realtimeInputConfig.activityHandling,"NO_INTERRUPTION");
          if (++frames === 4) {
            socket.send(JSON.stringify({serverContent:{inputTranscription:{text:"今日は"}}}));
            socket.send(Buffer.from(JSON.stringify({serverContent:{
              inputTranscription:{text:" busy"},outputTranscription:{text:"A busy day!"},
              modelTurn:{parts:[{inlineData:{data:Buffer.alloc(4800).toString("base64"),mimeType:"audio/pcm;rate=24000"}}]},
              turnComplete:true
            }})));
            replied = true;
          }
        }
      });
    });
    await page.route("https://generativelanguage.googleapis.com/**", route => {
      const parts = route.request().postDataJSON().contents[0].parts;
      if (parts[1]?.inlineData) {
        submissions++;
        assert.equal(parts[1].inlineData.mimeType,"audio/wav");
        assert.ok(!parts[0].text.includes("coffee"));
        assert.ok(!parts[0].text.includes("Test skill"));
        const wav = Buffer.from(parts[1].inlineData.data,"base64");
        assert.equal(wav.toString("ascii",0,4),"RIFF");
        assert.equal(wav.readUInt32LE(24),16000);
        assert.ok(wav.length >= 44+22*1280);
        assert.ok(wav.subarray(44,44+22*1280).some(byte => byte !== 0));
        assert.ok(wav.subarray(-1280).every(byte => byte === 0));
        return route.fulfill({json:{candidates:[{content:{parts:[{text:submissions === 1 ? mistake : "I love coffee."}]}}]}});
      }
      collections++;
      request = route.request().postData();
      return route.fulfill({json:{candidates:[{content:{parts:[{text:"Vocab: busy | 忙しい"}]}}]}});
    });
    await page.addInitScript(() => {
      localStorage.setItem("byokey-speak-tutorials-seen", JSON.stringify({chats:true,chatControls:true,vocabulary:true,progress:true,settings:true}));
      const get = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async options => {
        globalThis.micOpens = (globalThis.micOpens ?? 0) + 1;
        await new Promise(resolve => setTimeout(resolve,350));
        const stream = await get(options);
        globalThis.micTrack = stream.getAudioTracks()[0];
        return stream;
      };
      // Inject a tone only during the model's one-second passage. The tail is silent.
      globalThis.AudioContext.prototype.createMediaStreamSource = function() {
        const tone = this.createOscillator();
        const gain = this.createGain();
        gain.gain.value = 0;
        tone.connect(gain);
        tone.start();
        globalThis.testGain = gain.gain;
        return gain;
      };
      const start = AudioBufferSourceNode.prototype.start;
      const stop = AudioBufferSourceNode.prototype.stop;
      AudioBufferSourceNode.prototype.stop = function(...args) {
        if (this.buffer?.length === 24000) globalThis.cutOff = true;
        return stop.apply(this,args);
      };
      AudioBufferSourceNode.prototype.start = function(...args) {
        if (this.buffer?.length === 24000) {
          globalThis.testGain.setValueAtTime(0.1,args[0]+0.15);
          globalThis.testGain.setValueAtTime(0,args[0]+0.75);
        }
        if (this.buffer?.sampleRate === 24000) globalThis.played = true;
        return start.apply(this,args);
      };
    });
    await page.goto(url);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, {timeout:production ? 90000 : 30000});
    await page.waitForLoadState("load");
    await page.getByText("BYOKey Speakへようこそ",{exact:false}).first().waitFor();
    await page.evaluate(async () => {
      sessionStorage.setItem("byokey_speak_session_key","fixture");
      await new Promise(resolve => {
        const req = indexedDB.open("byokey-speak-pwa");
        req.onsuccess = () => {
          const tx = req.result.transaction("settings","readwrite");
          tx.objectStore("settings").put({id:"settings",value:{apiKeyMode:"session",onboardingDone:true,consentVersion:1,coachSkills:"Test skill"}});
          tx.oncomplete = () => resolve();
        };
      });
    });
    await page.reload();
    if (width === 375) {
      const nav = page.getByRole("navigation", {name:"Main"});
      await nav.getByRole("button", {name:"Settings"}).click();
      await page.getByRole("button", {name:"レベル、コーチ設定"}).click();
      await page.getByLabel("コーチの音声").selectOption("Kore");
      await page.waitForFunction(() => document.querySelector('option[value="Kore"]:checked'));
      await page.getByLabel("発音のベース").selectOption("ja");
      await page.waitForFunction(() => document.querySelector('option[value="ja"]:checked'));
      await page.reload();
    }
    await page.locator(".new-chat-pill").click();
    await page.locator(".live-button").click();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),true);
    await page.getByText("同意してLiveを開始").click();
    try { await page.getByText("今日は busy").waitFor(); }
    catch (e) { console.log(await page.locator("dialog").innerText(),errors,frames); throw e; }
    assert.ok(replied && setup.systemInstruction.parts[0].text.includes("Test skill"));
    const speech = setup.generationConfig.speechConfig;
    assert.equal(speech.voiceConfig.prebuiltVoiceConfig.voiceName, width === 375 ? "Kore" : "Zephyr");
    assert.equal(speech.languageCode, width === 375 ? "ja" : "en-US");
    assert.equal(await page.evaluate(() => globalThis.played),true);
    const shadow = page.getByRole("button", { name:"シャドーイング", exact:true });
    const talk = page.getByRole("button", { name:"フリートーク", exact:true });
    send({serverContent:{inputTranscription:{text:"シャドーイングがしたい"}}});
    if (width === 375) send({toolCall:{functionCalls:[{id:"s",name:"start_shadowing",args:{}}]}});
    else send({serverContent:{turnComplete:true}});
    await page.getByText("お手本です",{exact:true}).waitFor();
    assert.equal(await shadow.getAttribute("aria-pressed"),"true");
    assert.equal(setup.realtimeInputConfig.activityHandling,"NO_INTERRUPTION");
    assert.equal(setup.realtimeInputConfig.automaticActivityDetection.disabled,true);
    assert.equal(setup.inputAudioTranscription,undefined);
    assert.ok(opener.includes("今日は busy"));
    assert.deepEqual(setup.generationConfig.speechConfig,speech);
    send({serverContent:{outputTranscription:{text:"I love coffee."},modelTurn:{parts:[{inlineData:{
      data:Buffer.alloc(48000).toString("base64"),mimeType:"audio/pcm;rate=24000"
    }}]}}});
    send({serverContent:{turnComplete:true}});
    if (width === 1280) await page.getByText("ここまでの音声を送信",{exact:true}).click();
    await page.locator("dialog .user").getByText(mistake,{exact:true}).waitFor();
    await page.getByText(/聞き取れなかった語.*love/).waitFor();
    if (width === 1280) await page.getByText(/お手本と異なる語.*blue/).waitFor();
    assert.equal(submissions,1);
    assert.equal(followUps,0);
    if (width === 1280) await page.getByText("ここまでの音声を送信",{exact:true}).click();
    await page.locator("dialog .user").getByText("I love coffee.",{exact:true}).waitFor();
    if (width === 375) {
      await page.locator("dialog .coach").filter({hasText:"It was raining all morning."}).waitFor();
      assert.equal(followUps,1);
    } else {
      const retry = page.getByRole("button",{name:"お手本をもう一度リクエスト"});
      await retry.waitFor();
      assert.equal(followUps,1);
      await retry.click();
      await page.locator("dialog .coach").filter({hasText:"I love coffee."}).waitFor();
      assert.equal(followUps,2);
    }
    assert.equal(submissions,2);
    assert.ok(!await page.evaluate(() => globalThis.cutOff));
    assert.equal(connections,2);
    send({toolCall:{functionCalls:[{id:"t",name:"resume_conversation",args:{}}]}});
    await page.getByText("Hello!",{exact:true}).waitFor();
    assert.equal(setup.realtimeInputConfig.activityHandling,"START_OF_ACTIVITY_INTERRUPTS");
    await shadow.click();
    await page.getByText("お手本です",{exact:true}).waitFor();
    await talk.click();
    await page.getByText("Hello!",{exact:true}).waitFor();
    assert.equal(connections,5);
    assert.equal(collections,0);
    assert.equal(await page.evaluate(() => globalThis.micOpens),1);
    await page.getByText("Liveを終了",{exact:true}).click();
    await page.getByText(/単語帳に 1 件反映/).waitFor();
    assert.ok(request.includes("今日は busy"));
    assert.equal(collections,1);
    assert.ok(request.includes("I love coffee."));
    assert.ok(!request.includes("Speak ONLY the English example"));
    assert.equal(await page.evaluate(() => globalThis.micTrack.readyState),"ended");
    await page.locator("dialog button").click();
    await page.locator(".messages").getByText("今日は busy").waitFor();
    await page.locator(".messages .user").getByText(mistake,{exact:true}).waitFor();
    assert.deepEqual(errors,[]);
    console.log(width,"OK",frames,"frames");
    await page.close();
  }
} finally {
  await browser.close();
  server?.httpServer.close();
}
