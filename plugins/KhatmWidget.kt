package com.vellumpdf.app
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews
import android.service.quicksettings.TileService
import android.os.Build
private fun open(context:Context, route:String)=Intent(Intent.ACTION_VIEW,Uri.parse("khatmpdf:///"+route),context,MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
private fun shortcut(context:Context,route:String)=PendingIntent.getActivity(context,0,open(context,route),PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
class KhatmWidget:AppWidgetProvider(){
 override fun onUpdate(context:Context, manager:AppWidgetManager, ids:IntArray){
 val views=RemoteViews(context.packageName,R.layout.khatm_tools)
 views.setOnClickPendingIntent(R.id.khatm_scan,shortcut(context,"scan"))
 views.setOnClickPendingIntent(R.id.khatm_sign,shortcut(context,"insert"))
 views.setOnClickPendingIntent(R.id.khatm_folder,shortcut(context,"folder"))
 manager.updateAppWidget(ids,views)
 }
}
class KhatmTile:TileService(){
 @Suppress("DEPRECATION")
 override fun onClick(){
 super.onClick()
 if(Build.VERSION.SDK_INT>=34)startActivityAndCollapse(shortcut(this,"scan"))
 else startActivityAndCollapse(open(this,"scan"))
 }
}
