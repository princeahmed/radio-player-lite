import {Field, Toggle, SectionHeader} from "./Field";

const {SelectControl, __experimentalRadio: Radio, __experimentalRadioGroup: RadioGroup} = wp.components;
const {__} = wp.i18n;

export default function MetadataSettings({data, setData}) {
    const {
        metadataRefreshFrequency = 15,
        metadataCacheTtl = 15,
        metaDataTextSpeed = 10,
        metadataIgnore = '',
    } = data;

    return (
        <div className="tab-content">
            <SectionHeader icon="playlist" title={__('Now Playing & Metadata', 'radio-player')}/>

            <Field label={__('Refresh rate', 'radio-player')} description={__('How often the playing station checks for a new song. Other visible stations refresh less often, and hidden tabs pause.', 'radio-player')}>
                <SelectControl
                    value={String(metadataRefreshFrequency)}
                    onChange={v => setData(d => ({...d, metadataRefreshFrequency: v === 'never' ? 'never' : parseInt(v, 10)}))}
                    options={[
                        {label: __('Every 10 seconds', 'radio-player'), value: '10'},
                        {label: __('Every 15 seconds (recommended)', 'radio-player'), value: '15'},
                        {label: __('Every 30 seconds', 'radio-player'), value: '30'},
                        {label: __('Every minute', 'radio-player'), value: '60'},
                        {label: __('Every 2 minutes', 'radio-player'), value: '120'},
                        {label: __('Only once on page load', 'radio-player'), value: 'never'},
                    ]}
                    __nextHasNoMarginBottom
                />
            </Field>

            <Field label={__('Server cache', 'radio-player')} description={__('Your server asks each stream at most this often, no matter how many visitors are listening.', 'radio-player')}>
                <SelectControl
                    value={String(metadataCacheTtl)}
                    onChange={v => setData(d => ({...d, metadataCacheTtl: parseInt(v, 10)}))}
                    options={[5, 10, 15, 30, 60].map(n => ({label: `${n} ${__('seconds', 'radio-player')}`, value: String(n)}))}
                    __nextHasNoMarginBottom
                />
            </Field>

            <Field label={__('Title scrolling', 'radio-player')} description={__('Long song titles scroll when they do not fit.', 'radio-player')}>
                <RadioGroup label={__('Title scrolling', 'radio-player')} checked={String(metaDataTextSpeed)} onChange={v => setData(d => ({...d, metaDataTextSpeed: v}))} className="radio-player-radio-group">
                    <Radio value="disabled">{__('Off', 'radio-player')}</Radio>
                    <Radio value="20">{__('Slow', 'radio-player')}</Radio>
                    <Radio value="10">{__('Medium', 'radio-player')}</Radio>
                    <Radio value="5">{__('Fast', 'radio-player')}</Radio>
                </RadioGroup>
            </Field>

            <Field label={__('Find song artwork', 'radio-player')} description={__('Look up album covers on iTunes, Deezer and MusicBrainz when the stream has none. Each song is looked up once and cached for 30 days.', 'radio-player')}>
                <Toggle data={data} setData={setData} name="artworkLookup" def/>
            </Field>

            <Field label={__('Ignore list (all stations)', 'radio-player')} description={__('One per line. Titles containing these words (ads, jingles, station IDs) keep the previous song on screen and are left out of history. Each station can add its own list too.', 'radio-player')}>
                <textarea rows={4} className="large-text" value={metadataIgnore} placeholder={'Advertisement\nStation ID'} onChange={e => setData(d => ({...d, metadataIgnore: e.target.value}))}/>
            </Field>
        </div>
    );
}
