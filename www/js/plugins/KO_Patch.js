//=============================================================================
// KO_Patch.js
//=============================================================================
/*:
 * @plugindesc 한국어 패치 보조: 한글 폰트, 타이틀 '회상의 방', iOS Safari 사운드 대응
 * @author KO patch
 *
 * @help
 * 1. 한글 글꼴 대체 지정 (M+ 폰트에 한글이 없으므로 시스템 한글 폰트 사용)
 * 2. 타이틀 화면에 '회상의 방' 커맨드 추가
 *    - 게임 클리어 후 들어가는 회상의 방(맵 27)으로 바로 이동합니다.
 * 3. iOS / iPadOS Safari 사운드 대응
 *    - Safari에서는 m4a(.rpgmvm) 오디오를 사용
 *    - 무음 스위치가 켜져 있어도 소리가 나도록 audioSession 설정
 *    - 첫 터치/클릭 시 AudioContext 잠금 해제, 앱 전환 후 복귀 시 재개
 */

(function() {
    'use strict';

    //-------------------------------------------------------------------------
    // 1. Korean font fallback
    //-------------------------------------------------------------------------
    var KO_FONT = "GameFont, 'Apple SD Gothic Neo', 'AppleSDGothicNeo', " +
        "'Malgun Gothic', '맑은 고딕', 'Noto Sans KR', 'Noto Sans CJK KR', " +
        "'Nanum Gothic', Dotum, AppleGothic, sans-serif";

    Window_Base.prototype.standardFontFace = function() {
        return KO_FONT;
    };

    //-------------------------------------------------------------------------
    // 2. Title command: 회상의 방
    //-------------------------------------------------------------------------
    var RECOLLECTION_LABEL = '회상의 방';
    var ROOM_MAP_ID = 27, ROOM_X = 8, ROOM_Y = 9, ROOM_DIR = 8;
    var SW_GAME_CLEAR = 64;        // ★ゲームクリア (크리스탈이 세이브 메뉴로 동작)
    var SW_ROOM_INTRO_DONE = 65;   // ★回想部屋自動コメント完了 (클리어 축하 메시지 생략)

    var _makeCommandList = Window_TitleCommand.prototype.makeCommandList;
    Window_TitleCommand.prototype.makeCommandList = function() {
        _makeCommandList.call(this);
        var idx = this._list.length;
        for (var i = 0; i < this._list.length; i++) {
            if (this._list[i].symbol === 'options') { idx = i; break; }
        }
        this._list.splice(idx, 0, { name: RECOLLECTION_LABEL, symbol: 'recollection', enabled: true, ext: null });
    };

    var _createCommandWindow = Scene_Title.prototype.createCommandWindow;
    Scene_Title.prototype.createCommandWindow = function() {
        _createCommandWindow.call(this);
        this._commandWindow.setHandler('recollection', this.commandRecollection.bind(this));
    };

    Scene_Title.prototype.commandRecollection = function() {
        // commandNewGame resets the game (and ResidentWindow's hidden state), then goes to Scene_Map
        this.commandNewGame();
        $gameSwitches.setValue(SW_GAME_CLEAR, true);
        $gameSwitches.setValue(SW_ROOM_INTRO_DONE, true);
        var actor = $gameActors.actor(1);
        if (actor) {
            actor.setCharacterImage('karen02', 0);
            actor.setFaceImage('00_karen', 0);
        }
        $gamePlayer.setTransparent(false);
        $gamePlayer.refresh();
        $gamePlayer.reserveTransfer(ROOM_MAP_ID, ROOM_X, ROOM_Y, ROOM_DIR, 0);
    };

    //-------------------------------------------------------------------------
    // 3. iOS / Safari audio
    //-------------------------------------------------------------------------
    var ua = navigator.userAgent || '';
    var isIOS = /iPhone|iPad|iPod/i.test(ua) ||
        (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1); // iPadOS desktop UA
    var isSafari = /^((?!chrome|chromium|crios|fxios|edg|android).)*safari/i.test(ua);

    AudioManager.audioFileExt = function() {
        if (isIOS || isSafari || Utils.isMobileDevice() || !WebAudio.canPlayOgg()) {
            return '.m4a';
        }
        return '.ogg';
    };

    // Play through the iOS silent switch (Safari 16.4+ / iOS 17+)
    try {
        if (navigator.audioSession) {
            navigator.audioSession.type = 'playback';
        }
    } catch (e) {}

    function unlockAudio() {
        var ctx = WebAudio._context;
        if (!ctx) return;
        if (ctx.state !== 'running' && typeof ctx.resume === 'function') {
            try { ctx.resume(); } catch (e) {}
        }
        try {
            // A silent one-sample buffer, required by older iOS to unlock output
            var buffer = ctx.createBuffer(1, 1, 22050);
            var src = ctx.createBufferSource();
            src.buffer = buffer;
            src.connect(ctx.destination);
            if (src.start) src.start(0); else if (src.noteOn) src.noteOn(0);
        } catch (e) {}
        if (ctx.state === 'running') {
            WebAudio._unlocked = true;
        }
    }

    ['touchstart', 'touchend', 'pointerup', 'mousedown', 'click', 'keydown'].forEach(function(type) {
        document.addEventListener(type, unlockAudio, { capture: true, passive: true });
    });

    // Safari may interrupt the context when switching apps/tabs; resume when back.
    document.addEventListener('visibilitychange', function() {
        if (!document.hidden) unlockAudio();
    });
    window.addEventListener('pageshow', unlockAudio);
    window.addEventListener('focus', unlockAudio);

    var _createContext = WebAudio._createContext;
    WebAudio._createContext = function() {
        _createContext.call(this);
        var ctx = this._context;
        if (ctx && ctx.addEventListener) {
            ctx.addEventListener('statechange', function() {
                // iOS puts the context into 'interrupted' (e.g. phone call, app switch)
                if (ctx.state === 'interrupted' && !document.hidden) {
                    try { ctx.resume(); } catch (e) {}
                }
            });
        }
    };
})();
