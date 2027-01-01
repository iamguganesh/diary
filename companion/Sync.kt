package io.github.iamguganesh.diarysync

import android.app.Activity
import android.app.job.*
import android.content.*
import android.os.Bundle
import android.view.WindowManager
import android.widget.*
import androidx.health.connect.client.*
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.*
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.time.TimeRangeFilter
import kotlinx.coroutines.*
import java.net.*
import java.time.*
import kotlin.math.roundToInt
import org.json.*

private const val notice="Diary Sync reads only approved daily steps, distance and active calorie totals for today and the last six days. It sends them over HTTPS to your paired Diary account on Supabase when you open this app or sync. Optional background sync requires separate permission. No routes or raw samples are sent. The device key stays in app-private storage. Disconnect in Diary to revoke it. Delete imported days there after disconnecting. Revoke access in Health Connect settings."
private const val url="https://jbyzyqpyvclloeqbzzkv.supabase.co/rest/v1/rpc/send_activity"
private const val key="sb_publishable_MlpHNE_98ERST415vY2XhA_3HsFGGw6"
private const val bg="android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND"
private val steps=HealthPermission.getReadPermission(StepsRecord::class)
private val distance=HealthPermission.getReadPermission(DistanceRecord::class)
private val active=HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class)
private val Context.prefs get()=getSharedPreferences("pair",Context.MODE_PRIVATE)
private val Context.device get()=prefs.getString("device","").orEmpty()
private fun supported(c:HealthConnectClient)=c.features.getFeatureStatus(HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_IN_BACKGROUND)==HealthConnectFeatures.FEATURE_STATUS_AVAILABLE

private suspend fun sync(ctx:Context, background:Boolean=false):String {
    val token=ctx.device
    if(token.isEmpty()) return "Enter a pairing code first."
    val client=HealthConnectClient.getOrCreate(ctx)
    val allowed=client.permissionController.getGrantedPermissions()
    if(background && bg !in allowed) return "Background permission unavailable."
    if(steps !in allowed) return "Allow Steps in Health Connect first."
    val metrics=buildSet<androidx.health.connect.client.aggregate.AggregateMetric<*>> {
        add(StepsRecord.COUNT_TOTAL)
        if(distance in allowed) add(DistanceRecord.DISTANCE_TOTAL)
        if(active in allowed) add(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL)
    }
    val days=JSONArray()
    val zone=ZoneId.systemDefault()
    val today=LocalDate.now(zone)
    for(i in 0L..6L){
        val day=today.minusDays(i)
        val range=TimeRangeFilter.between(day.atStartOfDay(zone).toInstant(),day.plusDays(1).atStartOfDay(zone).toInstant())
        val result=client.aggregate(AggregateRequest(metrics,range))
        val item=JSONObject().put("day",day.toString())
        result[StepsRecord.COUNT_TOTAL]?.let{item.put("steps",it)}
        if(distance in allowed) result[DistanceRecord.DISTANCE_TOTAL]?.let{item.put("meters",it.inMeters.roundToInt())}
        if(active in allowed) result[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL]?.let{item.put("kcal",it.inKilocalories.roundToInt())}
        if(item.length()>1) days.put(item)
    }
    if(days.length()==0) return "No records yet. Check that Google Fit can write steps to Health Connect, walk with your phone and try again."
    currentCoroutineContext().ensureActive()
    if(token!=ctx.device) return "Pairing changed."
    val conn=URL(url).openConnection() as HttpURLConnection
    try {
        conn.requestMethod="POST"
        conn.instanceFollowRedirects=false
        conn.connectTimeout=15000
        conn.readTimeout=20000
        conn.doOutput=true
        conn.setRequestProperty("Content-Type","application/json")
        conn.setRequestProperty("apikey",key)
        conn.outputStream.use{it.write(JSONObject().put("device_key",token).put("totals",days).toString().toByteArray())}
        return when(conn.responseCode){
            in 200..299 -> "Synced ${days.length()} day(s). Reopen Activity in your unlocked Diary."
            400 -> "Check your pairing code and phone date. Generate a fresh code if needed."
            else -> "Sync failed (${conn.responseCode}). Try again later."
        }
    } finally {conn.disconnect()}
}

class SyncJob:JobService(){
    private var job:Job?=null
    override fun onStartJob(p:JobParameters):Boolean {
        job=CoroutineScope(Dispatchers.IO).launch {
            val retry=runCatching { sync(applicationContext,true) }.isFailure
            if(isActive) jobFinished(p,retry)
        }
        return true
    }
    override fun onStopJob(p:JobParameters):Boolean {job?.cancel();return false}
}

class Privacy:Activity(){
    override fun onCreate(state:Bundle?){
        super.onCreate(state)
        setContentView(ScrollView(this).apply{addView(TextView(context).apply{text=notice;textSize=18f;setPadding(48,100,48,100)})})
    }
}

class Main:Activity(){
    private val permission=PermissionController.createRequestPermissionResultContract()
    private val scope=CoroutineScope(SupervisorJob()+Dispatchers.IO)
    private lateinit var status:TextView
    private lateinit var code:EditText
    private lateinit var pair:Button
    private lateinit var forget:Button
    private lateinit var auto:Button
    private val scheduler get()=getSystemService(JobScheduler::class.java)
    private var running:Job?=null
    private fun display(){
        val paired=device.isNotEmpty()
        code.visibility=if(paired) 8 else 0
        pair.visibility=code.visibility
        forget.visibility=if(paired) 0 else 8
        auto.isEnabled=paired
        auto.text=if(scheduler.getPendingJob(12)==null)"Enable background sync" else "Stop background sync"
    }
    private fun runSync(){
        if(running?.isActive==true)return
        status.text="Checking Health Connect…"
        val old=device
        running=scope.launch {
            val message=try{sync(applicationContext)}catch(e:Exception){"Sync failed. Check Health Connect permissions and internet, then retry."}
            if(isActive) runOnUiThread{if(old==device)status.text=message}
        }
    }
    private fun ask(set:Set<String>,request:Int){
        try{startActivityForResult(permission.createIntent(this,set),request)}
        catch(e:Exception){status.text="Update Health Connect and open its app permissions."}
    }
    override fun onActivityResult(requestCode:Int,resultCode:Int,data:Intent?){
        super.onActivityResult(requestCode,resultCode,data)
        val granted=permission.parseResult(resultCode,data)
        if(requestCode==2 && bg in granted && device.isNotEmpty()){
            scheduler.schedule(JobInfo.Builder(12,ComponentName(this,SyncJob::class.java))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(3600000L).build())
            display()
        }
        if(device.isNotEmpty()) runSync() else status.text=if(steps in granted)"Steps allowed. Paste your code below." else "Allow Steps to sync."
    }
    override fun onCreate(state:Bundle?){
        super.onCreate(state)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        window.statusBarColor=0xff163889.toInt()
        val box=LinearLayout(this).apply{orientation=LinearLayout.VERTICAL;setPadding(48,72,48,100)}
        setContentView(ScrollView(this).apply{addView(box)})
        fun label(s:String,size:Float)=TextView(this).apply{
            text=s;textSize=size;setTextColor(0xff17263d.toInt());setPadding(0,16,0,24);box.addView(this)
        }
        fun button(s:String,f:()->Unit)=Button(this).apply{
            text=s;isAllCaps=false;setOnClickListener{f()};box.addView(this)
        }
        label("Diary Sync",30f)
        label("Daily totals from Health Connect",17f)
        if(HealthConnectClient.getSdkStatus(this)!=HealthConnectClient.SDK_AVAILABLE){
            label("Install or update Health Connect, complete setup and reopen Diary Sync.",18f);return
        }
        status=label("Allow steps, then unlock Diary → Activity → Pair phone.",17f)
        button("Allow Health Connect access"){ask(setOf(steps,distance,active),1)}
        code=EditText(this).apply{
            hint="Paste your private pairing code";isSingleLine=true;isSaveEnabled=false
            inputType=129;importantForAutofill=2;box.addView(this)
        }
        pair=button("Pair and sync"){
            val value=code.text.toString().trim()
            if(!Regex("[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}").matches(value)){
                status.text="Paste the full code from Activity."
            }else{
                prefs.edit().putString("device",value).apply();code.text.clear();display();runSync()
            }
        }
        button("Sync now"){runSync()}
        auto=button("Enable background sync"){
            if(scheduler.getPendingJob(12)!=null){scheduler.cancel(12);display()}
            else ask(setOf(bg),2)
        }
        if(!supported(HealthConnectClient.getOrCreate(this))){
            auto.visibility=8
            label("Background access unavailable. Open Diary Sync to refresh your activity.",15f)
        }
        forget=button("Forget this phone"){
            running?.cancel();scheduler.cancel(12);prefs.edit().clear().apply();display()
            status.text="Code removed. Also tap Disconnect in Diary to revoke it."
        }
        label(notice,14f);display()
        if(device.isNotEmpty())runSync()
    }
    override fun onDestroy(){scope.cancel();super.onDestroy()}
}
