const controls = document.getElementById("controls") as HTMLElement;
controls.style.display = "none";

const title = document.getElementsByTagName("h1")[0] as HTMLHeadingElement;
title.textContent = "DiverseSNP Trial";

// the server injects this participant's assigned test page
const data = (window as unknown as { __TRIAL_DATA__?: { testUrl: string } }).__TRIAL_DATA__;
const testLink = data
    ? `at <a href="${data.testUrl}">Test Site ${data.testUrl.replace("/test", "")}</a>`
    : "at [placeholder 2]";

title.insertAdjacentHTML("afterend",
    `<h3>Step 1</h3>
    <p>Access the <b>pre-survey form</b> at [placeholder 1].
    <h3>Step 2</h3>
    <p>View the test visualization ${testLink}.</p>
    <h3>Step 3</h3>
    <p>Access the <b>post-survey form</b> at [placeholder 3].`
);