'use client';

import { Stack } from '@mui/material';

import CampaignHistory from './sms-campaign-history';
import SmsCampaignComposer from './sms-campaign-composer';
import SmsSingleSendDialog from './sms-single-send-dialog';
import { useSmsCampaign } from './use-sms-campaign';

/**
 * Compose and send one SMS to a walk-in audience.
 *
 * The audience is a segment ("people who came back", "first-timers") rather than
 * a hand-picked list, and the recipient count is fetched before sending because
 * a campaign is a spend that cannot be undone once the provider accepts it.
 */
export default function SmsCampaignPanel() {
  const campaign = useSmsCampaign();

  return (
    <Stack gap={2}>
      <SmsCampaignComposer
        segments={campaign.segments}
        segment={campaign.segment}
        setSegment={campaign.setSegment}
        recencyDays={campaign.recencyDays}
        setRecencyDays={campaign.setRecencyDays}
        scheduledAt={campaign.scheduledAt}
        setScheduledAt={campaign.setScheduledAt}
        preview={campaign.preview}
        loading={campaign.loading}
        presetId={campaign.presetId}
        applyPreset={campaign.applyPreset}
        title={campaign.title}
        setTitle={campaign.setTitle}
        message={campaign.message}
        setMessage={campaign.setMessage}
        offerCode={campaign.offerCode}
        setOfferCode={campaign.setOfferCode}
        link={campaign.link}
        setLink={campaign.setLink}
        feedback={campaign.feedback}
        sending={campaign.sending}
        canSend={campaign.canSend}
        onSend={campaign.handleSend}
        onOpenSingle={() => campaign.setSingleOpen(true)}
      />

      <CampaignHistory
        campaigns={campaign.campaigns}
        segments={campaign.segments}
        onCancel={campaign.cancelCampaign}
      />

      <SmsSingleSendDialog
        open={campaign.singleOpen}
        sending={campaign.sending}
        orderNumber={campaign.singleOrder}
        setOrderNumber={campaign.setSingleOrder}
        phone={campaign.singlePhone}
        setPhone={campaign.setSinglePhone}
        message={campaign.singleMessage}
        setMessage={campaign.setSingleMessage}
        onClose={() => campaign.setSingleOpen(false)}
        onSend={campaign.sendSingle}
      />
    </Stack>
  );
}
