Around 3000 BCE the largest state in this data, Egypt, had about 1 million people. By 1938 the British Empire had 531 million. Seshat is a project, begun in 2011, in which historians and archaeologists turn what is known about past societies into data that can be compared: how many people, how much land, whether there were judges, coins, cavalry or a belief in hell. This is its Polaris-2026 release, cleaned up: 626 societies and about 55,000 coded values.

## What stands out

- **Belief that wrongdoing is punished was common early; punishment after death came later.** Among societies where the answer is known, one in nine believed in punishment after death in 500 BCE and four in five in 1000 CE. Even counting every "unknown" as a no, it went from 6% to 62%. The shift shows inside regions too: from 2 of 12 societies starting before 1 CE to all 9 after in Iran, 1 of 7 to all 12 in Anatolia and the Caucasus, and 0 of 10 to 7 of 10 in North China.
- **Rome's size was a record for 1,600 years.** Seshat puts it at 1 to 1.2 million people in 100 CE. No later city in the data is put higher until Edo (now Tokyo), with 1.3 million in 1721, though several reached about a million in between.
- **Half of the crises involved civil war.** Of 159 crises where the answer is known, 84 did. Population collapse was rare: 7 of 165. The Hundred Years' War and the Russian Revolution had the most consequences, 12 each of the 19 that count events.
- **Much is not known, and Seshat says so.** One value in seven is coded "unknown".

## Stories from this data

- [What did we learn by turning history into data?](https://datahub.io/blog/history-into-data): For 15 years a team has been turning what historians know into rows and columns. Here is what the big papers found, including the one that had to be withdrawn.
- [Seshat: the history of 626 societies, as data](https://datahub.io/blog/seshat-global-history): Highlights from the data in three charts: how big states got, when belief in punishment after death spread, and what happened in 166 crises.

## Data

- `data/polities.csv`: the 626 societies ("polities"), with name, region, and first and last year. Seven have no values yet.
- `data/observations.csv`: every coded value, one per row: polity, variable, value, how certain it is, and the years it applies to.
- `data/variables.csv`: the 172 variables, with Seshat's definitions and units.
- `data/crises.csv`: 166 crises, from the fall of Akkad to the 20th century, and which of 21 things happened.
- `data/polity-scale.csv`: population (people), territory (km²) and largest settlement (people), with one year per estimate, ready to chart.
- `data/beliefs-by-century.csv` and `data/crisis-consequences.csv`: the numbers behind the second and third charts.

Years are whole numbers and negative years are BCE. In `observations.csv`, no year means the value holds for the whole life of the polity; only 5% of rows have their own year. Number variables have a `number_from` and a `number_to`: usually a low and a high estimate, sometimes the value at the start and end of a period.

## Caveats

- **Some answers are both "present" and "absent".** Where experts disagree (`is_disputed`) or the evidence allows either (`is_uncertain`), Seshat gives both, so the same society and variable has two rows. There are 260 such pairs covering a society's whole life, all but two of them marked. Read each as one unsettled answer, and filter on those two columns before counting.
- **Shares leave out "unknown".** In 500 BCE, belief in punishment after death is known for 9 societies and unknown for 7; in 1000 CE, for 30 and 9. The mix of societies also changes from date to date. The counts are in `beliefs-by-century.csv`.
- **This is not a random sample of history.** Seshat began with 30 areas around the world, later 35, and has added others since. Shares are of the societies coded, not of all societies.
- **Estimates can be very wide.** The Maurya Empire's population is given as 15.5 to 181 million. The first chart uses the middle of each range, and where Seshat gives no date it uses the middle of the polity's life. Some dated values (49 rows) start more than a year outside the dates given for their society.
- **How societies are coded is debated.** A 2019 paper in *Nature* on moralizing gods that used Seshat data was [retracted in 2021](https://doi.org/10.1038/s41586-021-03656-3) after criticism of how missing evidence had been treated. "Unknown" and "absent" are kept apart here.
- **What we changed.** We left out 2,085 rows with no value and 187 exact repeats, and spelled out Seshat's codes (P, IA, SU) as words. We corrected one figure, the Habsburg territory in 1790, to match Seshat's live database (673,397 km², not 673,396,908). New York's population in 1880 (11,911,608) is also clearly wrong, but Seshat still gives it, so it is kept and marked in `polity-scale.csv`.
- **Twelve variables carry mixed signals from Seshat.** Human sacrifice and 11 kinds of luxury goods (1,539 rows) are in the public Polaris-2026 file, but Seshat's online codebook marks them as private. We follow the public file and have not confirmed this with Seshat.

## Source and licence

[Seshat: Global History Databank](https://seshat-db.com), [Polaris-2026 release](https://seshatdatabank.info/data), file of 25 February 2026 from [Seshat's GitHub](https://github.com/Seshat-Global-History-Databank/build_polaris_dataset), with definitions and crisis names from the Seshat database.

Licence: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), as set out in [Seshat's user agreement](https://seshat-db.com/terms/current/). The GitHub repository that holds the file has an MIT licence for its code; we follow the user agreement, which covers the data. You may share and adapt the data, also commercially, if you credit Seshat, say what you changed and use the same licence. The credit line Seshat asks for: "This research used data from the Seshat Databank (https://seshat-db.com) under the Creative Commons Attribution–ShareAlike 4.0 International License (CC BY-SA 4.0): https://creativecommons.org/licenses/by-sa/4.0/."

Please also cite Turchin, P. et al. (2015), "Seshat: The Global History Databank", *Cliodynamics* 6(1): 77–107, https://doi.org/10.21237/C7clio6127917.

This is DataHub's cleaned version, not an official Seshat product.

## Upkeep

A frozen snapshot of Polaris-2026, taken on 29 December 2026. To rebuild it: `npm install && node scripts/fetch.mjs && node scripts/build.mjs`.
