const body = document.body as HTMLElement;
body.style.maxWidth = "1000px";

const controls = document.getElementById("controls") as HTMLElement;
controls.style.display = "none";

const title = document.getElementsByTagName("h1")[0] as HTMLHeadingElement;
title.textContent = "DiverseSNP Trial";

// the server injects this participant's assigned test page
const data = (window as unknown as { __TRIAL_DATA__?: { testUrl: string } }).__TRIAL_DATA__;
const testLink = data
    ? `at <a target="_blank" href="${data.testUrl}">Test Site ${data.testUrl.replace("/test", "")}</a>`
    : "at [placeholder 2]";

title.insertAdjacentHTML("afterend",
    `<p>In this trial, you will be evaluating DiverseSNP, a visualization tool for exploring genetic diversity across the world's populations. DiverseSNP is based on PCA plots commonly found in genetics research, with additional features and interactivity.</p>
    <h3>Step 1</h3>
    <p>Complete <b>section 1</b> of the survey form at <a target="_blank" href="https://docs.google.com/forms/d/e/1FAIpQLSeF6isO-frGDbKbVWTf1ylQpQJmVmiDO4M1CcbhrkafGf2QIA/viewform?usp=publish-editor">this link</a>. After completing section 1, proceed to the next step.</p>
    <h3>Step 2</h3>
    <p>View the test visualization ${testLink}. During this trial, please keep in mind the following two objectives (you can refer back to the visualization as needed while completing the survey):</p>
    <ol>
        <li>Inspect these 3 populations using the tools available to you on the visualization. The post-survey will ask about the relationships between these populations, and what you were able to learn from the visualization.
            <ul>
                <li>Utah residents with N and W European Ancestry</li>
                <li>Colombian in Medellin, Colombia</li>
                <li>Gujarati Indian in Houston, TX</li>
            </ul>
        </li>

        <li>PCA plots like this one are frequently used in genetics research, but they are often taken out of context and misused to justify racist arguments. While viewing the visualization, try to evaluate <b>how easy</b> you think it would be for such an individual to abuse this visualization, if the website was publicly available, and what features make it easier or harder to abuse.</li>
    </ol>
    <h3>Step 3</h3>
    <p>Complete the rest of the survey form. You can refer back to the visualization as needed.</p>`
);