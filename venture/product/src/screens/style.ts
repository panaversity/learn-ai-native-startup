// Why: one look for the screen in a chat and the page behind a link. The AI app's own colours come first.
export const STYLE = `
.cb{--text:var(--color-text-primary,light-dark(#1c1c1a,#f3f2ee));--soft:var(--color-text-secondary,light-dark(#55534d,#b9b6ac));--line:var(--color-border-primary,light-dark(#cfccc2,#4c4a44));--ring:var(--color-ring-primary,light-dark(#1b5fbf,#8ab8ff));--mark:var(--color-background-secondary,light-dark(#f4f2ec,#2b2a27));--bad:var(--color-text-danger,light-dark(#a11b1b,#ff9d94));
color:var(--text);font:var(--font-text-md-size,1rem)/1.5 var(--font-sans,system-ui,sans-serif);overflow-wrap:anywhere}
.cb *{box-sizing:border-box}
.cb h1{font-size:1.25rem;line-height:1.3;margin:0 0 .25rem}.cb h2{font-size:1rem;margin:1.25rem 0 .25rem}
.cb p{margin:.25rem 0}.cb .soft{color:var(--soft)}
.cb fieldset{border:0;border-top:1px solid var(--line);margin:0;padding:.9rem 0;min-width:0}.cb legend{font-weight:600;padding:0;float:left;width:100%}.cb legend+*{clear:both}
.cb label.pick{display:flex;gap:.6rem;align-items:flex-start;padding:.45rem 0;cursor:pointer}.cb input[type=radio]{margin:.25rem 0 0;width:1.1rem;height:1.1rem;flex:none}
.cb textarea,.cb input[type=number]{display:block;width:100%;font:inherit;color:inherit;background:transparent;border:1px solid var(--line);border-radius:var(--border-radius-sm,6px);padding:.5rem;margin:.25rem 0 .5rem}
.cb button{font:inherit;color:inherit;background:transparent;border:1px solid var(--line);border-radius:var(--border-radius-sm,6px);padding:.55rem 1rem;margin:.5rem .5rem 0 0;min-height:44px;cursor:pointer}
.cb button.main{background:var(--text);color:var(--color-background-primary,light-dark(#fff,#1c1c1a));border-color:var(--text);font-weight:600}
.cb button:disabled{opacity:.5;cursor:default}
.cb :focus-visible{outline:3px solid var(--ring);outline-offset:2px}
.cb table{width:100%;border-collapse:collapse}.cb th,.cb td{text-align:left;vertical-align:top;padding:.4rem .6rem .4rem 0;border-bottom:1px solid var(--line)}.cb th{color:var(--soft);font-weight:400}.cb td.sum{white-space:nowrap;font-variant-numeric:tabular-nums}
.cb .box{background:var(--mark);border-radius:var(--border-radius-md,8px);padding:.75rem;margin:.75rem 0}.cb .bad{color:var(--bad)}
@media(max-width:480px){.cb thead{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}.cb tr{display:block;padding:.4rem 0;border-bottom:1px solid var(--line)}.cb td{display:block;border:0;padding:0}.cb td[data-name]::before{content:attr(data-name) ": ";color:var(--soft)}}
.cb:focus{outline:none}.cb .part{margin:1rem 0;padding:0 0 .75rem;border-bottom:1px solid var(--line)}.cb .part h2{margin-top:.5rem}
.cb .big{font-size:1.75rem;line-height:1.2;font-weight:600}.cb .gaps{padding-left:1.1rem;margin:.25rem 0}
.cb .bar{display:block;height:8px;border-radius:0 4px 4px 0;margin-top:4px}.cb .bar.now,.cb i.now{background:light-dark(#257de0,#338ced)}.cb .bar.then,.cb i.then{background:light-dark(#83817a,#8f8d86)}.cb .bar.then{margin-top:2px}
.cb .legend{display:flex;gap:1rem}.cb .legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:.4rem}
.cb .columns{display:flex;gap:2px;height:120px;margin:.75rem 0 .25rem}.cb .columns>div{flex:1;display:flex;flex-direction:column}.cb .columns .room{display:flex;align-items:flex-end}.cb .columns .room.below{align-items:flex-start;border-top:1px solid var(--line)}.cb .columns i{flex:1;border-radius:4px 4px 0 0}.cb .columns .below i{border-radius:0 0 4px 4px}.cb .columns i.open{opacity:.45}
.cb .ends{display:flex;justify-content:space-between}.cb summary{cursor:pointer;padding:.6rem 0;min-height:44px}
.cb .list{list-style:none;margin:0;padding:0}.cb .list li{display:flex;gap:.75rem;align-items:center;justify-content:space-between;padding:.35rem 0;border-top:1px solid var(--line)}.cb .list li>span{min-width:0}.cb .list button{margin:0;flex:none}
@media(forced-colors:active){.cb .bar,.cb i{forced-color-adjust:none;border:1px solid CanvasText}}
`;
