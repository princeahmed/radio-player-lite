import TopBar from "./Dashboard/TopBar";
import Hero from "./Dashboard/Hero";
import Changelog from "./Dashboard/Changelog";
import VideoModal from "./Dashboard/VideoModal";
import {Addons, Help, JustPlayed, OnAir, ProUpsell, QuickActions, Setup, ThisWeek, WhatsNew} from "./Dashboard/Sections";

const {useState} = React;

export default function Dashboard() {
    const [statsOn, setStatsOn] = useState(!!radioPlayer.settings?.enableStats);

    return (
        <div className="rp-dash rp-dash--home">
            <TopBar/>
            <main className="rp-dash-main">
                <div className="rp-dash-container">
                    <Hero/>
                    <QuickActions/>

                    <div className="rp-dash-split">
                        <div className="rp-dash-col">
                            <ThisWeek statsOn={statsOn}/>
                            <OnAir/>
                            <JustPlayed/>
                        </div>
                        <aside className="rp-dash-col">
                            <Setup onEnable={key => key === 'statistics' && setStatsOn(true)}/>
                            <Addons/>
                            <WhatsNew/>
                            <Help/>
                        </aside>
                    </div>

                    <ProUpsell/>
                </div>
            </main>
            <Changelog/>
            <VideoModal/>
        </div>
    );
}
