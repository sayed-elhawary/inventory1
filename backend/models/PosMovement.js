const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  company:{type:mongoose.Schema.Types.ObjectId,ref:'Company',required:true,index:true},
  session:{type:mongoose.Schema.Types.ObjectId,ref:'PosSession',required:true,index:true},
  direction:{type:String,enum:['in','out'],required:true},
  category:{type:String,enum:['client_collection','supplier_payment','invoice_collection','expense','other'],default:'other'},
  amount:{type:Number,required:true,min:0.01},
  paymentMethod:{type:String,enum:['cash','bank','transfer','card'],default:'cash'},
  description:{type:String,default:''}, reference:{type:String,default:''},
  partyName:{type:String,default:''}, createdBy:{type:mongoose.Schema.Types.ObjectId,ref:'User'}
},{timestamps:true});
schema.index({company:1,session:1,createdAt:1});
module.exports=mongoose.model('PosMovement',schema);
