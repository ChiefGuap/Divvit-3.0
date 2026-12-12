/** Where an unfinished campaign waits on this device ("Save & exit"), per signed-in user.
    v2: goal + total sleeves + a split per café (older drafts had weeks, dates and branded drinks). */
export const campaignDraftKey = (uid: string) => `divvit.mp.campaign2.${uid}`;
